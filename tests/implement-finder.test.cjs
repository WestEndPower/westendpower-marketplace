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
