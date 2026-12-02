'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const product = {SKU: '667540', BrandID: 'HONDA', AssemblyOption: 'T'};
const source = fs.readFileSync('universal/price-tag-payments.js', 'utf8');

function preview(stock = [], changeLine = line => line) {
 const calls = [];
 const quote = (body, extra = {}) => ({
  ok: true, paymentMethod: body.paymentMethod, fulfillment: body.fulfillment, issues: [], excludedFactoryFreight: [],
  total: body.paymentMethod === 'cash' ? 3221.34 : 3306.42, stockPricingVersion: 1,
  lines: body.items.map(({inventoryId, ...item}) => changeLine({
   ...item, pricingSource: inventoryId ? 'stock' : 'orderable', unitPrice: inventoryId ? 2900 : 3000
  })), ...extra
 });
 const window = {WestEndPayments: {inventory: async () => stock}};
 vm.runInNewContext(source, {
  window,
  fetch: async (url, options) => {
   const body = JSON.parse(options.body);
   calls.push(body);
   const reply = (json, status = 200) => ({ok: status === 200, status, json: async () => json});
   if (url.endsWith('/customer-finance-programs')) return reply({ok: true, programs: [
    {ProgramID: 'longest', APR: 9, TermMonths: 48}, {ProgramID: 'short', APR: 5.99, TermMonths: 6},
    {ProgramID: 'notEligible', APR: 5.99, TermMonths: 24}, {ProgramID: 'useMe', APR: 5.99, TermMonths: 12}
   ]});
   if (body.requests) return reply({ok: true, quotes: body.requests.map(r => ({
    quote: r.paymentMethod === 'cash' ? quote(r) : quote(r, {excludedFactoryFreight: [{}]})
   }))});
   const id = body.financeProgramIds.HONDA;
   if (id === 'notEligible') return reply({ok: false, error: 'Program not eligible'}, 400);
   return reply(quote(body, {financePlans: [{brandId: 'HONDA', program: {ProgramID: id}, monthlyPayment: 288.86, requiredDown: 0, applicationFee: 50}]}));
  }
 });
 const api = window.WEPShowroomPayments;
 return {
  load: async (product, params, signal) => api.load(product, params, signal, await api.source(product, params)),
  source: api.source, calls
 };
}

test('uses one-unit pickup quotes, omits incomplete totals, ranks APR before term', async () => {
 const {load, calls} = preview();
 const result = await load(product, new URLSearchParams('brand=HONDA&stockChoice=orderable'), new AbortController().signal);
 assert.equal(result.cash.total, 3221.34);
 assert.equal(result.credit, null);
 assert.equal(result.finance.plan.program.ProgramID, 'useMe');
 assert.equal(result.finance.quote.total, 3306.42);
 assert.equal(result.finance.plan.monthlyPayment, 288.86);
 assert.deepEqual(calls.filter(q => q.financeProgramIds).map(q => q.financeProgramIds.HONDA), ['notEligible', 'useMe']);
 assert.equal(calls.find(c => c.requests).requests[0].items[0].quantity, 1);
 assert.equal(calls.find(c => c.requests).requests[0].fulfillment, 'NEW_MILFORD');
});

test('quotes the exact chosen unit or reports stale stock without quoting another unit', async () => {
 const {load, calls} = preview([{selectionId: 'unit-A', unitRef: 'A'}, {selectionId: 'unit-B', unitRef: 'B'}]);
 const signal = new AbortController().signal;
 await assert.rejects(load(product, new URLSearchParams('unit=C'), signal), /no longer available/);
 assert.equal(calls.length, 0);
 const result = await load(product, new URLSearchParams('unit=B'), signal);
 assert.equal(result.inventoryId, 'unit-B');
 assert.equal(result.unitRef, 'B');
 assert.equal(result.cash.lines[0].unitPrice, 2900);
 assert.equal(calls.find(c => c.requests).requests[0].items[0].inventoryId, 'unit-B');
});

test('unselected card tags offer each stock unit and bypass the picker for explicit orders or zero stock', async () => {
 const stock = [{selectionId: 'unit-A', unitRef: 'A'}];
 const signal = new AbortController().signal;
 const auto = await preview(stock).source(product, new URLSearchParams('inventoryId='));
 assert.equal(auto.choices[0].selectionId, 'unit-A');
 const orderable = await preview(stock).load(product, new URLSearchParams('stockChoice=orderable'), signal);
 assert.equal(orderable.inventoryId, '');
 assert.equal(orderable.orderable, true);
 const multiple = await preview([...stock, {selectionId: 'unit-B', unitRef: 'B'}]).source(product, new URLSearchParams());
 assert.equal(multiple.choices.length, 2);
 const noStock = await preview().load(product, new URLSearchParams(), signal);
 assert.equal(noStock.inventoryId, '');
});

test('an exact stock tag rejects quotes for a different source or echoed inventory ID', async () => {
 for (const fields of [{pricingSource: 'orderable'}, {inventoryId: 'unit-B'}]) {
  const {load} = preview([{selectionId: 'unit-A', unitRef: 'A'}], line => ({...line, ...fields}));
  const result = await load(product, new URLSearchParams('unit=A'), new AbortController().signal);
  assert.equal(result.cash, null);
  assert.equal(result.finance, null);
 }
});
