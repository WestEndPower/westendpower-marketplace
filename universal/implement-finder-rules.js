(function(root, factory) {
  const rules = factory();
  if (typeof module === 'object' && module.exports) module.exports = rules;
  else root.WEPImplementFinder = rules;
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';
  const clean = value => String(value ?? '').trim();
  const normalized = value => clean(value).toLowerCase().replace(/[^a-z0-9]/g, '');
  const positive = value => /^\d+(?:\.\d+)?$/.test(clean(value)) && Number(value) > 0 ? Number(value) : null;
  const categoryPhotos = {
    'Box Blade': 'box-blades', 'Grader Blade': 'grader-blades', 'Land Grader': 'land-graders',
    'Landscape Rake': 'landscape-rakes', 'Rotary Cutter': 'rotary-cutters', 'Rotary Tiller': 'rotary-tillers',
    'Disc Harrow': 'disc-harrows', 'Cultivator': 'cultivators', 'Subsoiler': 'subsoilers',
    'Spreader': 'spreaders', 'Bed Shaper': 'bed-shapers', 'Disc Mower': 'disc-mowers',
    'Hay Baler': 'hay-balers', 'Hay Rake': 'hay-rakes'
  };
  const labels = {
    brand: 'Tractor brand', model: 'Tractor model', engineHp: 'Engine HP', ptoHp: 'PTO HP',
    hitch: '3-point hitch category', lift: '3 pt lift capacity (lb)', width: 'Outside rear tire width (in.)'
  };
  function specValues(row) {
    const specs = new Map();
    for (let i = 1; i <= 20; i++) {
      const label = clean(row['SpecLabel' + i]);
      const value = clean(row['SpecValue' + i]);
      if (label && value && !specs.has(normalized(label))) specs.set(normalized(label), {label, value});
    }
    return specs;
  }
  function range(value) {
    const match = clean(value).replace(/\s+and\s+up$/i, '+').match(/^(?:(min(?:imum)?|max(?:imum)?)\s*:?\s*)?(\d+(?:\.\d+)?)(?:\s*(?:[-–—]|to)\s*(\d+(?:\.\d+)?))?\s*(\+)?(?:\s*hp)?$/i);
    if (!match) return null;
    const [, boundary, first, second, plus] = match;
    const low = positive(first), high = positive(second);
    if (!low || (second && (!high || high < low || boundary || plus)) || (boundary && plus)) return null;
    if (/^max/i.test(boundary || '')) return {min: null, max: low};
    if (plus || /^min/i.test(boundary || '')) return {min: low, max: null};
    return {min: low, max: high || low};
  }
  function hitch(value) {
    const match = normalized(value).match(/^(limited)?cat(?:egory)?([0-4])$/);
    return match ? {category: match[2], limited: Boolean(match[1])} : null;
  }
  function widthInches(value) {
    const match = clean(value).match(/^(\d+(?:\.\d+)?)\s*(in(?:ches)?\.?|"|ft\.?|feet|')$/i);
    if (!match) return null;
    return positive(match[1]) * (/^(?:ft|feet|')/i.test(match[2]) ? 12 : 1) || null;
  }
  function catalogTractorSpecs(row) {
    const specs = specValues(row);
    const value = (...keys) => keys.map(key => specs.get(key)?.value).find(Boolean);
    const hp = text => positive(clean(text).match(/^(\d+(?:\.\d+)?)\s*(?:hp\b|$)/i)?.[1]);
    const hitchValue = hitch(value('3pointhitchcategory', '3pointhitch', '3pthitch', 'hitchtype'));
    const lift = [...specs.values()].find(({label, value}) =>
      /^(?:3point|3pt|rear3point|rear3pt)lift/.test(normalized(label)) &&
      /(?:(?:\bat\s+|@\s*)24\s*(?:in(?:ches)?\b|")|\b24[\s-]*(?:in(?:ches)?\.?|")\s+behind\b)/i
        .test(label + ' ' + value));
    const liftPounds = clean(lift?.value).match(/^((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(?:lbs?\b|pounds?\b)/i)?.[1];
    return {
      engineHp: hp(value('grossenginehp', 'grossenginepower', 'enginehp', 'enginepower')),
      ptoHp: hp(value('rearptohp', 'rearptopower', 'ptohp', 'ptopower')),
      hitch: hitchValue ? (hitchValue.limited ? 'Limited ' : '') + 'Category ' + hitchValue.category : null,
      lift: positive(liftPounds?.replace(/,/g, '')),
      width: widthInches(value('outsidereartirewidth', 'reartirewidthoutsidetooutside',
        'reartirewidthoutside', 'rearoutsidewidth', 'outsidereartirewidthin', 'outsidereartirewidthinches',
        'reartirewidthoutsidetooutsidein'))
    };
  }
  function findCatalogTractor(rows, brand, model) {
    const wanted = normalized(model), make = normalized(brand);
    if (!wanted) return null;
    const matches = rows.filter(row =>
      /^(T|TRUE|YES|Y|1)$/i.test(clean(row.Active)) &&
      /^(?:(?:sub[- ]?compact|compact|utility|agricultural) )?tractors?$/i.test(clean(row.Category)) &&
      (clean(row.BrandID) || clean(row.BrandName)) &&
      (!make || [row.BrandID, row.BrandName].some(value => normalized(value) === make)) &&
      [row.Model, row.SKU].some(value => normalized(value) === wanted));
    const exactSkus = matches.filter(row => normalized(row.SKU) === wanted);
    const candidates = exactSkus.length ? exactSkus : matches;
    if (!candidates.length) return null;
    const brands = new Set(candidates.map(row => normalized(row.BrandID || row.BrandName)));
    if (brands.size > 1) return {ambiguous: true};
    const ratings = candidates.map(catalogTractorSpecs);
    const specs = {}, conflicts = [];
    for (const key of Object.keys(ratings[0])) {
      const values = new Set(ratings.map(rating => rating[key]).filter(value => value !== null));
      if (values.size === 1) specs[key] = [...values][0];
      if (values.size > 1) conflicts.push(key);
    }
    const row = candidates[0];
    return {brand: clean(row.BrandName || row.BrandID), brandId: clean(row.BrandID).toUpperCase(),
      model: clean(row.Model || row.SKU), specs, conflicts};
  }
  function isImplement(row) {
    return /^yanmar$/i.test(clean(row.BrandID)) && /^tarter attachment$/i.test(clean(row.FreightGroup)) &&
      /^(T|TRUE|YES|Y|1|X)$/i.test(clean(row.Active)) && Boolean(clean(row.SKU));
  }
  function category(row) {
    const name = clean(row.SubCategory);
    return name ? (/s$/i.test(name) ? name : /ch$/i.test(name) ? name + 'es' : name.replace(/([^aeiou])y$/i, '$1ie') + 's') : 'Other Implements';
  }
  function categoryImage(row) {
    const name = categoryPhotos[clean(row.SubCategory)];
    return name ? 'brands/yanmar/images/implements/' + name + '.jpg' : '';
  }
  function evaluate(row, tractor, fullWidth = false) {
    const specs = specValues(row);
    const value = (...keys) => keys.map(key => specs.get(key)?.value).find(Boolean);
    const checks = [];
    let excludes = false;
    const engine = range(value('requiredenginehp', 'enginehp'));
    const pto = range(value('requiredptohp', 'ptohp'));
    const hitchSpec = value('hitchtype', '3pointhitchcategory', '3pointhitch');
    const dualHitch = normalized(hitchSpec).match(/^cat(?:egory)?([0-4])([0-4])$/);
    const requiredHitches = dualHitch ? dualHitch.slice(1).map(category => ({category, limited: false})) :
      [hitch(hitchSpec)].filter(Boolean);
    const enteredHitch = hitch(tractor.hitch);
    const power = [
      {name: 'Engine HP', entered: positive(tractor.engineHp), required: engine, other: pto},
      {name: 'PTO HP', entered: positive(tractor.ptoHp), required: pto, other: engine}
    ];
    for (const {name, entered, required, other} of power) {
      if (required && entered === null) {
        checks.push('Confirm tractor ' + name + '.');
      } else if (required && ((required.min !== null && entered < required.min) || (required.max !== null && entered > required.max))) {
        excludes = true;
      } else if (required && (entered === required.min || entered === required.max)) {
        checks.push(name + ' is at the published limit.');
      } else if (!required && !other && entered !== null) {
        checks.push('The workbook has no ' + name + ' requirement.');
      }
    }
    if (!engine && !pto && !power.some(entry => entry.entered !== null)) checks.push('The workbook has no horsepower requirement.');
    const compatibleHitch = enteredHitch && requiredHitches.find(required => enteredHitch.category === required.category);
    if (enteredHitch && requiredHitches.length && !compatibleHitch) excludes = true;
    else if ((requiredHitches.length && (!compatibleHitch || enteredHitch.limited !== compatibleHitch.limited)) ||
        (!requiredHitches.length && (enteredHitch || hitchSpec))) checks.push('Confirm 3-point hitch fit.');
    if (/rotary cutter/i.test(clean(row.SubCategory))) checks.push('Verify rear lift and transport clearance for this rotary cutter.');
    const workingWidth = widthInches(value('workingwidth', 'cuttingwidth', 'tillingwidth', 'rakingwidth', 'gradingwidth', 'cultivationwidth'));
    const tractorWidth = positive(tractor.width);
    const clearance = workingWidth && tractorWidth ? Math.round((workingWidth - tractorWidth) * 100) / 100 : null;
    if (fullWidth && clearance !== null && clearance < 0) excludes = true;
    if (fullWidth && tractorWidth && workingWidth === null) checks.push('The workbook has no working width.');
    return {excludes, checks, clearance};
  }
  function photo(row) {
    const image = clean(row.ImageURL).replace(/\\/g, '/');
    if (/^https:\/\//i.test(image)) return image;
    if (/^(?:brands\/yanmar\/)?images\/[\w./ -]+$/i.test(image) && !image.split('/').some(part => part === '..' || part === '.')) return image;
    return '';
  }
  function cartRow(row, quantity, setupSelected, price) {
    if (!isImplement(row) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 || !(price > 0)) throw Error('Review the implement, price and quantity before adding it.');
    const assemblyOption = clean(row.AssemblyOption).toUpperCase();
    return {brandId: 'YANMAR', type: 'attachment', sku: clean(row.SKU), quantity,
      productName: clean(row.Description) || clean(row.SKU), itemPrice: price, assemblyOption,
      assemblyAmount: Math.max(0, Number(row.AssemblyAmount) || 0),
      setupSelected: assemblyOption === 'F' || (assemblyOption === 'T' && setupSelected)};
  }
  return {clean, labels, specValues, isImplement, category, categoryImage, evaluate, findCatalogTractor, photo, cartRow};
});
