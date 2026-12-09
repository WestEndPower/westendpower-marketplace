const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync('universal/published-category-links.js', 'utf8');
const origin = 'https://westendpower-configurator-api.westendpower-nm.workers.dev';

function fixture(pages) {
  const window = {};
  let requests = 0;
  const document = {
    createElement: () => ({
      setAttribute(key, value) { this[key] = value; },
      append(...nodes) { this.childNodes = nodes; },
      focus() { document.activeElement = this; }
    })
  };
  vm.runInNewContext(script, {window, document, URL, fetch: async () => {
    requests++;
    return {ok: Boolean(pages), json: async () => ({brands: [{id: 'HONDA', pages}]})};
  }});
  const makeButton = (className, label, childNodes) => ({
    className, childNodes,
    getAttribute: () => label,
    replaceWith(anchor) { this.replacement = anchor; }
  });
  const heading = makeButton('shop-tile-name', '', ['Generators']);
  const image = makeButton('shop-subimage', 'View all Generators', [{tag: 'img'}]);
  const createCard = (brand, category, buttons) => ({
    dataset: {builderBrand: brand, builderCategory: category},
    querySelectorAll(selector) {
      assert.equal(selector, 'button.shop-tile-name, button.shop-subimage');
      return buttons.filter(button => !button.replacement);
    }
  });
  const unrelated = makeButton('shop-tile-name', '', ['Tillers']);
  const cards = [createCard('HONDA', 'Generators', [heading, image]), createCard('HONDA', 'Tillers', [unrelated])];
  document.activeElement = image;
  const host = {querySelector: () => cards[0], querySelectorAll: () => cards};
  return {run: () => window.WEPPublishedCategoryLinks.enhance(host), heading, image, unrelated, document, calls: () => requests};
}

test('category headings and images use the verified Builder link without replacing the focus or image content', async () => {
  const f = fixture([
    {category: 'Generators', url: 'https://example.com/pages/wrong'},
    {label: 'Generators', url: origin + '/pages/honda-filtered'},
    {category: 'Generators', url: origin + '/pages/honda-generators-2'}
  ]);
  await Promise.all([f.run(), f.run()]);
  assert.equal(f.calls(), 1);
  assert.equal(f.heading.replacement.href, origin + '/pages/honda-generators-2');
  assert.equal(f.image.replacement.href, f.heading.replacement.href);
  assert.equal(f.image.replacement['aria-label'], 'View all Generators');
  assert.equal(f.image.replacement.childNodes[0], f.image.childNodes[0]);
  assert.equal(f.document.activeElement, f.image.replacement);
  assert.equal(f.unrelated.replacement, undefined);
});

test('a page-directory outage preserves the existing Marketplace category buttons', async () => {
  const f = fixture(null);
  await f.run();
  assert.equal(f.heading.replacement, undefined);
  assert.equal(f.image.replacement, undefined);
});
