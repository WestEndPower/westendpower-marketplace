const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');
const buildBuy = require('../universal/build-buy-tools.js');

const product = { SKU: 'TOOL', Model: 'Test blower' };
const runtime = {
  ToolSKU: 'TOOL', Active: 'T',
  BatteryID1: 'AP200S', RunTimeMax1: '30',
  BatteryID2: 'AP300S', RunTimeMax2: '45',
  BatteryID3: 'AP400S', RunTimeMax3: '60'
};
const currentBattery = { SKU: 'CURRENT', BatteryID: 'AP200S', Model: 'Current battery', Active: 'T' };
const oldBattery = { SKU: 'OLD', BatteryID: 'AP300S', Model: 'Old battery', Active: 'F', TOOL: 'T' };

async function renderRuntimeChart(compatibility, batteries) {
  const page = fs.readFileSync('runtime-chart.html', 'utf8');
  assert.match(page, /<script src="universal\/build-buy-tools\.js\?v=[^"]+"><\/script>/);
  const script = page.match(/<script>\s*([\s\S]+?)<\/script>/)[1];
  const tables = new Map([
    ['products.csv', [product]],
    ['compatibility-runtime.csv', compatibility],
    ['batteries.csv', batteries]
  ]);
  const elements = { back: {}, app: {} };
  const context = {
    window: { WEPBuildBuy: buildBuy },
    document: { getElementById: id => elements[id] },
    location: { search: '?sku=TOOL' },
    URLSearchParams,
    fetch: async url => ({
      ok: true,
      text: async () => {
        const rows = tables.get(url.split('/').pop());
        const headers = [...new Set(rows.flatMap(Object.keys))];
        return [headers.join(','), ...rows.map(row => headers.map(header => row[header] ?? '').join(','))].join('\n');
      }
    })
  };
  await vm.runInNewContext(script.replace('\ninit();', '\nreturn init();'), context);
  return elements.app.innerHTML;
}

test('inactive batteries stay hidden from tool options and both runtime views', async () => {
  const batteries = [currentBattery, oldBattery];
  const context = buildBuy.context(product, [runtime], batteries, []);
  assert.deepEqual(context.batteries.map(battery => battery.SKU), ['CURRENT']);
  assert.doesNotMatch(buildBuy.chartMarkup(context), /Old battery|45 min/);

  const html = await renderRuntimeChart([runtime], batteries);
  assert.match(html, /Current battery.*30 min/);
  assert.doesNotMatch(html, /Old battery|AP300S|45 min|AP400S|60 min/);

  const restocked = [currentBattery, { ...oldBattery, Active: 'T' }];
  assert.match(await renderRuntimeChart([runtime], restocked), /Old battery.*45 min/);
  assert.deepEqual(buildBuy.context(product, [runtime], restocked, []).batteries.map(battery => battery.SKU), ['CURRENT', 'OLD']);
});

test('standalone chart handles disabled runtime rows and unavailable batteries', async () => {
  const disabled = await renderRuntimeChart([{ ...runtime, Active: 'F' }], [currentBattery]);
  assert.match(disabled, /No runtime chart is available/);
  assert.doesNotMatch(disabled, /Current battery/);

  const noBatteries = await renderRuntimeChart([runtime], [oldBattery]);
  assert.match(noBatteries, /No compatible battery runtime data is listed/);
  assert.doesNotMatch(noBatteries, /Old battery/);
});

test('both runtime views read extended battery slots in order with gaps', async () => {
  const extended = {
    BatteryID15: 'AP500S', RunTimeMax15: '90',
    ...runtime,
    BatteryID11: 'AP100P', RunTimeMin11: '35', RunTimeMax11: '55',
    BatteryID13: 'AP300P', RunTimeMin13: '60'
  };
  const batteries = [
    currentBattery,
    { SKU: 'ELEVEN', BatteryID: 'AP100P', Active: 'T' },
    { SKU: 'THIRTEEN', BatteryID: 'AP300P', Active: 'F' },
    { SKU: 'FIFTEEN', BatteryID: 'AP500S', Active: 'T' }
  ];
  const context = buildBuy.context(product, [extended], batteries, []);
  assert.deepEqual(context.batteries.map(battery => battery.SKU), ['CURRENT', 'ELEVEN', 'FIFTEEN']);
  assert.equal(buildBuy.runtimeText(context, batteries[1]), '35–55 min');
  assert.match(buildBuy.chartMarkup(context), /AP500S.*Up to 90 min/);
  assert.doesNotMatch(buildBuy.chartMarkup(context), /THIRTEEN|AP300P/);

  const html = await renderRuntimeChart([extended], batteries);
  assert.match(html, /Current battery.*AP100P.*35 - 55 min.*AP500S.*90 min/);
  assert.doesNotMatch(html, /AP300P/);
});
