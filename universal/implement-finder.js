(() => {
  'use strict';
  const rules = window.WEPImplementFinder;
  const kit = window.WEPKitComponents;
  const $ = id => document.getElementById(id);
  const form = $('tractor-specs');
  const fields = Object.keys(rules.labels);
  const contacts = {
    NM: {email: 'sales@westendpower.com', text: '+18603558722', phone: '+18603558722'},
    DA: {email: 'dawepe@westendpower.com', text: '+14754443901', phone: '+12037923030'}
  };
  let rows = [], selectedCategory = '', contactRow = null, activeRow = null, lookupReview = null;
  let lookupController, returnToFit = false;

  function node(tag, text, attrs = {}) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    return element;
  }
  const button = (title, callback) => {
    const element = node('button', title, {type: 'button'});
    element.addEventListener('click', callback);
    return element;
  };
  const unitPrice = row => kit.activeSale(row) ?? kit.amount(row.MSRP);
  const price = value => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(value);
  const tractor = () => Object.fromEntries(fields.map(key => [key, rules.clean(form.elements[key].value)]));
  const check = row => rules.evaluate(row, tractor(), form.elements.fullWidth.checked);
  function link({row, build = false, category = selectedCategory} = {}) {
    const url = new URL('implements.html', location.href);
    for (const [key, value] of Object.entries(tractor())) if (value) url.searchParams.set(key, value);
    if (form.elements.fullWidth.checked) url.searchParams.set('fullWidth', '1');
    if (category) url.searchParams.set('category', category);
    if (row) url.searchParams.set('sku', row.SKU);
    if (build) url.searchParams.set('build', '1');
    return url;
  }
  function figure(row, representative = false) {
    const exact = rules.photo(row);
    const photo = exact || rules.categoryImage(row);
    const figure = node('figure');
    const placeholder = () => figure.replaceChildren(node('div', 'Image Coming Soon', {class: 'no-photo'}));
    if (photo) {
      const image = node('img', '', {src: photo, alt: representative ? rules.category(row) : row.Description, loading: 'lazy'});
      image.addEventListener('error', placeholder, {once: true});
      figure.append(image);
      if (!exact && !representative) figure.append(node('figcaption', 'Category photo'));
    } else placeholder();
    return figure;
  }
  function specs(row) {
    const list = node('dl');
    for (const {label, value} of rules.specValues(row).values()) {
      const line = node('div');
      line.append(node('dt', label), node('dd', value));
      list.append(line);
    }
    return list;
  }
  function priceLine(row) {
    const line = node('p', '', {class: 'price'});
    const shown = unitPrice(row), msrp = kit.amount(row.MSRP);
    if (shown > 0) {
      if (msrp > shown) line.append(node('s', price(msrp)));
      line.append(document.createTextNode(price(shown)));
    } else line.append(button('Contact Us', () => showContact(row)));
    return line;
  }
  function render() {
    const entered = tractor();
    form.elements.fullWidth.disabled = !(Number(entered.width) > 0);
    if (form.elements.fullWidth.disabled) form.elements.fullWidth.checked = false;
    const candidates = rows.map(row => ({row, fit: check(row)})).filter(({fit}) => !fit.excludes);
    const groups = new Map();
    for (const {row} of candidates) {
      const name = rules.category(row);
      if (!groups.has(name) || (!rules.photo(groups.get(name)) && rules.photo(row))) groups.set(name, row);
    }
    const choices = [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([name, row]) => {
      const choice = button('', () => { selectedCategory = selectedCategory === name ? '' : name; render(); });
      choice.setAttribute('aria-pressed', String(selectedCategory === name));
      choice.append(figure(row, true), node('strong', name));
      return choice;
    });
    if (selectedCategory) choices.unshift(button('View all implements', () => { selectedCategory = ''; render(); }));
    $('categories').replaceChildren(...choices);
    const results = candidates.filter(({row}) => !selectedCategory || rules.category(row) === selectedCategory);
    $('status').textContent = results.length ? results.length + (results.length === 1 ? ' implement' : ' implements') :
      'No implements match the current filters.';
    $('products').replaceChildren(...results.map(({row, fit}) => {
      const article = node('article', '', {class: 'product', id: 'implement-' + row.SKU});
      const actions = node('div', '', {class: 'actions'});
      const tag = new URL('price-tag.html', location.href);
      tag.search = new URLSearchParams({brand:'YANMAR', sku:row.SKU, implement:'1', return:link({row}).search});
      actions.append(node('a', 'Price Tag', {href: tag.href}), unitPrice(row) > 0
        ? button('Build & Buy', () => enterBuild(row))
        : button('Contact Us', () => showContact(row)));
      article.append(figure(row), node('h3', row.Description || row.SKU), node('p', 'SKU ' + row.SKU), specs(row), priceLine(row));
      if (fit.clearance !== null) article.append(node('p', fit.clearance >= 0 ? 'Covers both rear tire tracks' :
        Math.abs(fit.clearance) + ' in. narrower than your rear tire tracks', {class: 'fit-note'}));
      const missing = fit.checks.filter(issue => issue.startsWith('The workbook has no '));
      if (missing.length) article.append(node('p', missing.join(' '), {class: 'fit-note'}));
      article.append(actions);
      return article;
    }));
    history.replaceState(history.state, '', link({row: activeRow}));
  }
  function enterBuild(row) {
    activeRow = row;
    history.replaceState(history.state, '', link({row}));
    const {checks} = check(row);
    const destination = link({row, build: true});
    if (!checks.length) { location.assign(destination); return; }
    $('fit-checks').replaceChildren(...checks.map(issue => node('li', issue)));
    $('continue-to-build').href = destination.href;
    $('fit-dialog').showModal();
  }
  function showBuild(row) {
    const fit = check(row);
    if (fit.excludes) return false;
    $('browse').hidden = true;
    form.hidden = true;
    $('build').hidden = false;
    $('return-to-results').href = link({row}).href + '#implement-' + encodeURIComponent(row.SKU);
    const card = node('article', '', {class: 'build-card'});
    card.append(node('h2', row.Description || row.SKU, {id: 'build-title'}), node('p', 'SKU ' + row.SKU),
      figure(row), specs(row), priceLine(row));
    const options = node('form');
    const amount = kit.amount(row.AssemblyAmount), assembly = rules.clean(row.AssemblyOption).toUpperCase();
    const quantityLabel = node('label', 'Quantity');
    const quantity = node('input', '', {type: 'number', name: 'quantity', value: '1', min: '1', max: '99', required: ''});
    quantityLabel.append(quantity);
    options.append(quantityLabel);
    const setup = node('input', '', {type: 'checkbox'});
    if (assembly === 'T' && amount > 0) {
      const setupLabel = node('label', '', {class: 'check'});
      setupLabel.append(setup, document.createTextNode('Dealer setup · ' + price(amount) + ' each'));
      options.append(setupLabel);
    } else if (assembly === 'F' && amount > 0) card.append(node('p', 'Required dealer setup · ' + price(amount) + ' each'));
    const actions = node('div', '', {class: 'actions'});
    const add = node('button', 'Add to Cart', {type: 'submit', class: 'primary'});
    if (!(unitPrice(row) > 0)) add.disabled = true;
    const cart = node('a', 'View Cart', {href: 'cart.html'});
    if (add.disabled) actions.append(button('Contact Us', () => showContact(row)));
    actions.append(add, cart);
    options.append(actions);
    options.onsubmit = event => {
      event.preventDefault();
      try {
        const item = rules.cartRow(row, quantity.valueAsNumber, setup.checked, unitPrice(row));
        const items = JSON.parse(localStorage.getItem('wepCart') || '[]');
        if (!Array.isArray(items)) throw Error('Your cart could not be read.');
        const existing = items.find(entry => entry.brandId === item.brandId && entry.type === item.type &&
          entry.sku === item.sku && !entry.packageId && Boolean(entry.setupSelected) === item.setupSelected);
        const count = (Number(existing?.quantity) || 0) + item.quantity;
        if (count > 99) throw Error('Maximum quantity is 99 per item.');
        if (existing) Object.assign(existing, item, {quantity: count});
        else items.push(item);
        localStorage.setItem('wepCart', JSON.stringify(items));
        $('cart-message').textContent = item.quantity + ' × ' + item.sku + ' added. View Cart to review your order.';
      } catch (error) {
        $('cart-message').textContent = error.message;
      }
    };
    card.append(options);
    $('build-content').replaceChildren(card);
    return true;
  }
  function updateContact() {
    const store = contacts[$('contact-store').value];
    const lines = Object.entries(tractor()).filter(([, value]) => value)
      .map(([key, value]) => rules.labels[key] + ': ' + value);
    if (contactRow) {
      lines.push('Implement: ' + contactRow.SKU + ' · ' + (contactRow.Description || contactRow.SKU));
      lines.push(...check(contactRow).checks.map(issue => 'Fit check: ' + issue));
    }
    lines.push('Marketplace: ' + link({row: contactRow}).href);
    const body = encodeURIComponent(lines.join('\n'));
    $('email').href = 'mailto:' + store.email + '?subject=' + encodeURIComponent('West End implement question') + '&body=' + body;
    $('text').href = 'sms:' + store.text + '?body=' + body;
    $('call').href = 'tel:' + store.phone;
  }
  function showContact(row) {
    contactRow = row;
    returnToFit = $('fit-dialog').open;
    if (returnToFit) $('fit-dialog').close();
    updateContact();
    $('contact-dialog').showModal();
  }
  $('contact-store').addEventListener('change', updateContact);
  $('contact').onclick = () => showContact(activeRow);
  $('fit-contact').onclick = () => showContact(activeRow);
  $('contact-back').onclick = () => $('contact-dialog').close();
  $('contact-dialog').addEventListener('close', () => { if (returnToFit) $('fit-dialog').showModal(); });

  function lookupMessage(message) {
    $('lookup-status').hidden = false;
    $('lookup-status').textContent = message;
  }
  function reviewLookup(result, input) {
    const specs = Object.entries(result.specs || {}).filter(([key, value]) =>
      fields.includes(key) && !['brand', 'model'].includes(key) && ['string', 'number'].includes(typeof value) && rules.clean(value));
    const sources = (result.sources || []).filter(source => /^https:\/\//i.test(source.url));
    const caution = result.manufacturerVerified ? 'Review these values and confirm they match your tractor configuration.' :
      'Manufacturer specs couldn’t be verified. Confirm these values before relying on the match.';
    lookupMessage(caution);
    $('lookup-review-note').textContent = caution;
    $('lookup-values').replaceChildren(...specs.map(([key, value]) => node('li', rules.labels[key] + ': ' + value)));
    $('lookup-sources').replaceChildren(...sources.map(source => {
      const paragraph = node('p');
      paragraph.append(node('a', source.title || 'View source', {href: source.url, target: '_blank', rel: 'noopener noreferrer'}));
      return paragraph;
    }));
    lookupReview = {input, specs, caution};
    $('apply-specs').disabled = !specs.length;
    $('lookup-dialog').showModal();
  }
  $('lookup').onclick = async () => {
    const {brand, model} = tractor();
    if (!brand || !model) {
      lookupMessage('Enter your tractor brand and model to look up specs.');
      form.elements[brand ? 'model' : 'brand'].focus();
      return;
    }
    lookupController?.abort();
    lookupController = new AbortController();
    const controller = lookupController;
    $('lookup').disabled = true;
    lookupMessage('Looking up manufacturer specs…');
    try {
      const response = await fetch('https://westendpower-tractor-specs.westendpower-nm.workers.dev/tractor-specs', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({brand, model}),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(55000)])
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || 'Lookup is unavailable.');
      if (!controller.signal.aborted && tractor().brand === brand && tractor().model === model) reviewLookup(result, {brand, model});
    } catch (error) {
      if (!controller.signal.aborted) lookupMessage('Manufacturer specs couldn’t be verified. Enter any specs you know or contact West End.');
    } finally {
      if (lookupController === controller) $('lookup').disabled = false;
    }
  };
  $('apply-specs').onclick = () => {
    if (!lookupReview) return;
    const {input, specs, caution} = lookupReview;
    const current = tractor();
    if (current.brand === input.brand && current.model === input.model) {
      for (const [key, value] of specs) form.elements[key].value = value;
      lookupMessage(caution);
      render();
    }
    $('lookup-dialog').close();
  };
  form.addEventListener('input', event => {
    if (['brand', 'model'].includes(event.target.name)) {
      lookupController?.abort();
      $('lookup-status').hidden = true;
    }
    if (rows.length) render();
  });
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => {
    lookupController?.abort();
    $('lookup-status').hidden = true;
    setTimeout(render, 0);
  });
  async function start() {
    const params = new URLSearchParams(location.search);
    for (const key of fields) if (params.has(key)) form.elements[key].value = params.get(key);
    form.elements.fullWidth.checked = params.get('fullWidth') === '1';
    selectedCategory = params.get('category') || '';
    try {
      const response = await fetch('brands/yanmar/data/attachments.csv');
      if (!response.ok) throw Error('The implements catalog is unavailable.');
      rows = WEPBuildBuy.parseCSV(await response.text()).filter(rules.isImplement);
      if (!rows.length) throw Error('No implements are currently listed.');
      activeRow = rows.find(row => row.SKU === params.get('sku')) || null;
      if (params.get('build') === '1' && activeRow && showBuild(activeRow)) return;
      render();
      if (params.get('contact') === '1') showContact(activeRow);
      if (activeRow && location.hash) document.getElementById('implement-' + activeRow.SKU)?.scrollIntoView();
    } catch (error) {
      $('status').textContent = error.message;
    }
  }
  start();
})();
