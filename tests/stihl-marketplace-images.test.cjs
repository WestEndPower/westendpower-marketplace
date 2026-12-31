'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { encode, parse, sync } = require('../scripts/marketplace-sync.cjs');

test('STIHL publish uses exact or compact SKU photos before workbook links and skips model matching', t => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'wep-stihl-images-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const source = path.join(fixture, 'configurator');
  const root = path.join(fixture, 'marketplace');
  const options = {
    brand: 'stihl',
    sourceFile: path.join(source, 'data', 'products.csv'),
    root,
    backupRoot: path.join(fixture, 'backup'),
  };

  function write(parent, relative, contents) {
    const file = path.join(parent, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, contents);
  }

  const productHeaders = ['SKU', 'Category', 'Model', 'Series', 'ImageURL'];
  write(source, 'data/products.csv', encode(productHeaders, [
    { SKU: '1234 567 8901 US', Model: 'FS 91' },
    { SKU: '2345 678 9012', ImageURL: 'https://example.com/photo.jpg' },
    { SKU: '4811 011 1513 US', Model: 'BGE 61' },
    { SKU: '4811 011 1540 US', Model: 'BGE 71', ImageURL: 'images/Products/BGE71.jpg' },
    { SKU: '4811 011 1541 US', Model: 'BGE 71', ImageURL: ' model ' },
    { SKU: '4811 011 1542 US', Model: 'BGE 71', ImageURL: 'SKU' },
    { SKU: '4811 011 1543 US', Model: 'BGE 71', ImageURL: 'SKU' },
    { SKU: '4811 011 1544 US', Model: 'No Photo', ImageURL: 'Model' },
    { SKU: 'URL-ONLY', ImageURL: 'https://example.com/workbook.jpg' },
  ]));
  write(root, 'brands/stihl/data/products.csv', encode(productHeaders, []));
  write(source, 'data/attachments.csv', encode(['SKU', 'BrandID'], [
    { SKU: '4180 200 0471 US', BrandID: 'STIHL' },
    { SKU: 'AS 2us', BrandID: 'STIHL' },
    { SKU: 'NO IMAGE', BrandID: 'STIHL' },
  ]));
  write(source, 'images/1234 567 8901 US.jpg', 'exact');
  write(source, 'images/Products/12345678901.jpg', 'compact duplicate');
  write(source, 'images/23456789012.jpg', 'unused');
  write(source, 'images/Products/FS91.jpg', 'model behind exact sku');
  write(source, 'images/Products/BGE61.jpg', 'model only');
  write(source, 'images/Products/BGE71.jpg', 'linked model');
  write(source, 'images/48110111540.jpg', 'sku behind model link');
  write(source, 'images/Products/48110111541.jpg', 'sku behind model preference');
  write(source, 'images/Products/48110111542.jpg', 'preferred sku');
  write(source, 'images/Products/41802000471.JPG', 'attachment');
  write(root, 'brands/stihl/images/AS2US.jpg', 'published');

  const first = sync(options);
  assert.equal(first.imageCount, 6);
  const read = name => parse(fs.readFileSync(path.join(root, 'brands/stihl/data', name + '.csv'), 'utf8')).rows;
  assert.deepEqual(read('products').map(row => row.ImageURL), [
    'brands/stihl/images/1234 567 8901 US.jpg',
    'brands/stihl/images/23456789012.jpg',
    '',
    'brands/stihl/images/48110111540.jpg',
    'brands/stihl/images/Products/48110111541.jpg',
    'brands/stihl/images/Products/48110111542.jpg',
    '',
    '',
    'https://example.com/workbook.jpg',
  ]);
  assert.deepEqual(read('attachments').map(row => [row.SKU, row.ImageURL]), [
    ['4180 200 0471 US', 'brands/stihl/images/Products/41802000471.JPG'],
    ['AS 2us', 'brands/stihl/images/AS2US.jpg'],
    ['NO IMAGE', ''],
  ]);
  assert.equal(fs.readFileSync(path.join(root, 'brands/stihl/images/Products/41802000471.JPG'), 'utf8'), 'attachment');
  assert.equal(sync(options).changed, false);
});
