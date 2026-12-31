'use strict';

const fs = require('node:fs');
const path = require('node:path');

const imageExtension = /\.(?:jpe?g|png|webp|gif|svg)$/i;
const webImage = /^(?:https?:)?\/\/[^/\s]+/i;

function imageFiles(root) {
  if (!fs.existsSync(root)) return [];
  const directory = fs.readdirSync(root, { withFileTypes: true })
    .find(entry => entry.isDirectory() && entry.name.toLowerCase() === 'images');
  if (!directory) return [];
  const files = [];

  function visit(folder) {
    for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
      const file = folder + '/' + entry.name;
      if (entry.isDirectory()) visit(file);
      else if (entry.isFile() && imageExtension.test(entry.name) && fs.statSync(path.join(root, file)).size > 0) files.push(file);
    }
  }

  visit(directory.name);
  return files;
}

function selectMarketplaceImages(brand, sourceFile, root) {
  const sourceRoot = path.dirname(path.dirname(sourceFile));
  const publicBrandRoot = path.join(root, 'brands', brand);
  const source = imageFiles(sourceRoot);
  const published = imageFiles(publicBrandRoot);
  const shared = ['billygoat', 'yanmar'].includes(brand) ? imageFiles(root) : [];
  const localLinks = new Map();
  const skuImages = new Map();

  for (const file of [...source, ...published]) {
    if (brand === 'toro' && !/^images\/products\/[^/]+$/i.test(file)) continue;
    if (brand === 'billygoat' && !/^images\/products\/[^/]+$/i.test(file)) continue;
    const key = file.toLowerCase();
    if (localLinks.has(key)) continue;
    localLinks.set(key, file);
    const stem = path.posix.parse(file).name.toUpperCase();
    const matches = skuImages.get(stem) || [];
    matches.push(file);
    skuImages.set(stem, matches);
  }
  const sharedLinks = new Map(shared.map(file => [file.toLowerCase(), file]));

  return row => {
    const sku = String(row.SKU || '').trim().toUpperCase();
    const keys = brand === 'stihl'
      ? [sku, sku.replace(/\s+US$/, '').replace(/\s/g, '')]
      : [sku];
    for (const key of new Set(keys)) {
      const matches = skuImages.get(key) || [];
      if (matches.length === 1) return matches[0];
      if (matches.length > 1) {
        console.warn('Multiple ' + brand + ' SKU images for ' + sku + '; using the workbook link if supplied.');
        break;
      }
    }

    const link = String(row.ImageURL || '').trim();
    if (webImage.test(link)) return link;
    const relative = link.replace(/\\/g, '/').replace(/^\.\//, '');
    const prefix = 'brands/' + brand + '/';
    const local = relative.toLowerCase().startsWith(prefix) ? relative.slice(prefix.length) : relative;
    return localLinks.get(local.toLowerCase()) || sharedLinks.get(local.toLowerCase()) || '';
  };
}

module.exports = { selectMarketplaceImages };
