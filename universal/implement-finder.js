export default function startImplementFinder(loadProducts) {
  'use strict';
  const rules = window.WEPImplementFinder;
  const kit = window.WEPKitComponents;
  const $ = id => document.getElementById(id);
  const form = $('tractor-specs');
  const lookup = $('implement-lookup');
  const modelStatus = $('tractor-model-status');
  const autoSpecs = new Set();
  const catalogFields = ['brand', 'engineHp', 'ptoHp', 'hitch', 'lift', 'width'];
  let catalogProducts, lookupVersion = 0;
  const typeOptions = $('implement-type-options');
  const allTypes = 'all';
  const selectedTypes = new Set();
  const search = $('market-search');
  const grid = $('market-grid');
  const app = $('market-app');
  const categoryPanel = $('market-category-panel');
  const layout = app.querySelector('.market-layout');
  const results = app.querySelector('.market-results');
  const resultsNav = node('div', '', {class: 'implement-result-nav'});
  const resultStatus = node('span', '', {role: 'status'});
  const compare = new Set();
  const paymentPreviews = new Map();
  const payments = window.WestEndPayments;
  const financeObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      financeObserver.unobserve(entry.target);
      const row = rows.find(item => item.SKU === entry.target.dataset.key);
      if (row) void showCardFinance(row);
    }
  }, {rootMargin: '100px'}) : null;
  let scoped = [];
  const fields = Object.keys(rules.labels);
  const contacts = {
    NM: {email: 'sales@westendpower.com', text: '+18603558722', phone: '+18603558722'},
    DA: {email: 'dawepe@westendpower.com', text: '+14754443901', phone: '+12037923030'}
  };
  let rows = [], contactRow = null, activeRow = null;
  let returnToFit = false;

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
  const html = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char]);
  const unitPrice = row => kit.activeSale(row) ?? kit.amount(row.MSRP);
  const price = value => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(value);
  const tractor = () => Object.fromEntries(fields.map(key => [key, rules.clean(form.elements[key].value)]));
  const check = row => rules.evaluate(row, tractor(), form.elements.fullWidth.checked);
  function link({row, build = false, categories = selectedTypes, includeSearch = true} = {}) {
    const url = new URL('shop-by-product.html', location.href);
    url.searchParams.set('shop', 'implements');
    for (const [key, value] of Object.entries(tractor())) if (value) url.searchParams.set(key, value);
    if (autoSpecs.size) url.searchParams.set('autoSpecs', [...autoSpecs].join(','));
    if (form.elements.fullWidth.checked) url.searchParams.set('fullWidth', '1');
    for (const category of categories) url.searchParams.append('category', category);
    if (includeSearch && search.value.trim()) url.searchParams.set('q', search.value.trim());
    if (row) url.searchParams.set('sku', row.SKU);
    if (build) url.searchParams.set('build', '1');
    return url;
  }
  function figure(row) {
    const exact = rules.photo(row);
    const photo = exact || rules.categoryImage(row);
    const figure = node('figure');
    const placeholder = () => figure.replaceChildren(node('div', 'Image Coming Soon', {class: 'no-photo'}));
    if (photo) {
      const image = node('img', '', {src: photo, alt: row.Description || row.SKU, loading: 'lazy'});
      image.addEventListener('error', placeholder, {once: true});
      figure.append(image);
      if (!exact) figure.append(node('figcaption', 'Category photo'));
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
  function browseNavigation(title) {
    resultsNav.replaceChildren(
      node('a', 'Implement Categories', {href: link({categories: [], includeSearch: false}).href}),
      node('strong', title), resultStatus
    );
  }
  function categoryTile(name, row) {
    const href = link({categories: [name]}).href;
    const card = node('article', '', {class: 'shop-tile shop-carousel', 'aria-label': name, 'data-count': '1'});
    const heading = node('h2', '', {class: 'shop-tile-heading'});
    heading.append(node('a', name, {class: 'shop-tile-name', href}));
    const windowEl = node('div', '', {class: 'shop-carousel-window'});
    const slide = node('div', '', {class: 'shop-slide'});
    const tile = node('div', '', {class: 'shop-subtile'});
    const photoLink = node('a', '', {class: 'shop-subimage', href, 'aria-label': 'View ' + name});
    const source = rules.photo(row) || rules.categoryImage(row);
    if (source) {
      const photo = node('img', '', {src: source, alt: '', loading: 'lazy'});
      photo.addEventListener('error', () => photoLink.replaceChildren(node('span', 'View equipment')), {once: true});
      photoLink.append(photo);
    } else photoLink.append(node('span', 'View equipment'));
    tile.append(photoLink, node('a', 'View All', {class: 'shop-sublabel', href, 'aria-label': 'View all ' + name}));
    slide.append(tile, node('div', '', {class: 'shop-product-powers'}));
    windowEl.append(slide);
    const rotation = node('div', '', {class: 'shop-carousel-controls'});
    rotation.append(node('button', '‹', {type: 'button', disabled: '', 'aria-label': 'Previous photo'}),
      node('span', '1 / 1', {class: 'shop-slide-position'}), node('button', '›', {type: 'button', disabled: '', 'aria-label': 'Next photo'}));
    card.append(heading, windowEl, rotation);
    return card;
  }
  function paymentPreview(row) {
    if (!paymentPreviews.has(row.SKU)) {
      const pending = (async () => {
        const programs = await payments.programs('YANMAR', row.SKU, '');
        const program = payments.bestMarketplaceFinanceProgram(programs);
        const summary = program ? await payments.quote('YANMAR', row.SKU, row, 'finance', program, '') : null;
        return {programs, summary};
      })().catch(() => null);
      paymentPreviews.set(row.SKU, pending);
    }
    return paymentPreviews.get(row.SKU);
  }

  function financeLinks(row) {
    const destination = link({row, build: true});
    const action = (label, section) => '<a class="market-payment-options" data-implement-action="build" href="' +
      html(destination.href + '#' + section) + '">' + label + '</a>';
    return '<div class="market-card-price-links">' + action('View All Promotions', 'implement-promotions') +
      action('Out-the-Door Price', 'wep-itemized-quote') + '</div>';
  }

  async function showCardFinance(row) {
    const preview = await paymentPreview(row);
    const host = grid.querySelector('[data-key="' + CSS.escape(row.SKU) + '"] [data-implement-finance]');
    if (!host || !preview?.summary) return;
    const {summary} = preview;
    host.innerHTML = window.WestEndMarketplaceCard.financeMarkup(summary, financeLinks(row), {
      money: price, rebateNote: summary.rebateCompatible === false, freightNote: !summary.freightConfirmed
    });
  }

  function priceTagLink(row) {
    const tag = new URL('price-tag.html', location.href);
    tag.search = new URLSearchParams({brand: 'YANMAR', sku: row.SKU, implement: '1', return: link({row}).search});
    return tag.href;
  }

  async function inventoryCount(row) {
    const stock = await payments.inventory('YANMAR', row.SKU);
    return stock.reduce((total, unit) => total + Number(unit.quantity), 0);
  }

  async function updateStockButton(row, control) {
    try {
      const count = await inventoryCount(row);
      if (count > 0) control.textContent = 'In-Stock (' + count + ')';
    } catch { /* Keep Check Availability when live inventory is unavailable. */ }
  }

  async function showInventory(row) {
    const dialog = $('implement-inventory');
    const status = $('implement-inventory-status');
    dialog.dataset.sku = row.SKU;
    $('implement-inventory-title').textContent = 'Inventory · ' + row.SKU;
    $('implement-print-tag').href = priceTagLink(row);
    status.textContent = 'Checking availability…';
    dialog.showModal();
    const publishedStatus = rules.clean(row.Availability);
    try {
      const count = await inventoryCount(row);
      if (dialog.dataset.sku !== row.SKU) return;
      status.textContent = count > 0 ? 'In stock (' + count + ')' :
        /^Available to Order$/i.test(publishedStatus) ? 'Available to Order' : 'Contact us to confirm availability.';
    } catch {
      if (dialog.dataset.sku === row.SKU) status.textContent = 'Contact us to confirm availability.';
    }
  }

  function card({row, fit}, index) {
    const variant = {sku: row.SKU, description: row.Description, price: unitPrice(row) || 0, marketplaceRow: {
      ...row, ImageURL: rules.photo(row) || rules.categoryImage(row)
    }, specs: Object.fromEntries([...rules.specValues(row).values()].map(entry => [entry.label, entry.value]))};
    const notes = fit.clearance === null ? '' : '<small class="implement-fit-note">' +
      (fit.clearance >= 0 ? 'Covers both rear tire tracks' :
        Math.abs(fit.clearance) + ' in. narrower than your rear tire tracks') + '</small>';
    const sale = kit.activeSale(row), msrp = kit.amount(row.MSRP);
    const family = {brand: 'YANMAR', key: row.SKU, model: row.Model, componentType: 'attachment', variants: [variant]};
    return window.WestEndMarketplaceCard.render(family, {
      implement: {buildUrl: link({row, build: true}).href, notes,
        finance: variant.price > 0 ? '<div data-implement-finance>' + financeLinks(row) + '</div>' : ''},
      selectedPriceVariant: () => variant,
      priceChoices: () => [{v: variant, variants: [variant]}],
      pricePanel: () => '<div class="pp-box pp-compact-base" data-pp-box="tool"><button type="button" class="pp-price-select" data-implement-action="' +
        (variant.price > 0 ? 'build' : 'contact') + '"><span>' + (variant.price > 0 ? 'YANMAR Base Price:' : 'Contact Us') + '</span><span class="pp-prices">' +
        (sale !== null ? '<del>' + price(msrp) + '</del>' : '') +
        (variant.price > 0 ? '<strong>' + price(variant.price) + '</strong>' : '') + '</span></button></div>',
      selectedStock: () => null,
      stockHeaderMarkup: () => '<button type="button" class="implement-stock-button" data-implement-action="inventory" aria-haspopup="dialog">Check Availability</button>',
      sawHeaderBars: () => '',
      promoInfo: () => null,
      money: price,
      state: {shopMode: 'implements', compare},
      imagePriority: index === 0 ? 'high' : 'auto'
    });
  }
  function populateTypeFilters() {
    const types = [...new Set(rows.map(rules.category))].sort((a, b) => a.localeCompare(b));
    for (const type of [allTypes, ...types]) {
      const label = node('label');
      const input = node('input', '', {type: 'checkbox', name: 'implement-type', value: type});
      label.append(input, node('span', type === allTypes ? 'All Implement Types' : type));
      typeOptions.append(label);
    }
  }

  function render() {
    const entered = tractor();
    form.elements.fullWidth.disabled = !(Number(entered.width) > 0);
    if (form.elements.fullWidth.disabled) form.elements.fullWidth.checked = false;
    const query = search.value.trim().toLowerCase();
    const candidates = rows.map(row => ({row, fit: check(row)})).filter(({row, fit}) =>
      !fit.excludes && (!query || [row.SKU, row.Description, row.Model, rules.category(row)].some(value => rules.clean(value).toLowerCase().includes(query))));
    const showingCategories = !selectedTypes.size && !query;
    categoryPanel.hidden = !showingCategories;
    layout.hidden = showingCategories;
    form.hidden = lookup.hidden = showingCategories;
    financeObserver?.disconnect();
    app.classList.toggle('shop-category-home', showingCategories);
    if (showingCategories) {
      const groups = new Map();
      for (const {row} of candidates) {
        const name = rules.category(row);
        if (!groups.has(name) || (!rules.photo(groups.get(name)) && rules.photo(row))) groups.set(name, row);
      }
      $('market-categories').replaceChildren(...[...groups].sort(([a], [b]) => a.localeCompare(b))
        .map(([name, row]) => categoryTile(name, row)));
    } else {
      const showAllTypes = !selectedTypes.size || selectedTypes.has(allTypes);
      for (const input of typeOptions.querySelectorAll('input')) {
        input.checked = input.value === allTypes ? showAllTypes : selectedTypes.has(input.value);
      }
      scoped = showAllTypes ? candidates : candidates.filter(({row}) => selectedTypes.has(rules.category(row)));
      browseNavigation(!showAllTypes && selectedTypes.size === 1 ? [...selectedTypes][0] : 'Implements');
      resultStatus.textContent = scoped.length ? scoped.length + (scoped.length === 1 ? ' implement' : ' implements') : 'No implements match the current filters.';
      grid.innerHTML = scoped.map(card).join('');
      grid.querySelectorAll('.implement-stock-button').forEach((control, index) => {
        void updateStockButton(scoped[index].row, control);
      });
      updateCompare();
      for (const element of grid.querySelectorAll('.market-card:has([data-implement-finance])')) {
        if (financeObserver) financeObserver.observe(element);
        else {
          const row = rows.find(item => item.SKU === element.dataset.key);
          if (row) void showCardFinance(row);
        }
      }
    }
    history.replaceState(history.state, '', link({row: activeRow}) + location.hash);
  }
  function updateCompare() {
    const count = scoped.filter(({row}) => compare.has(row.SKU)).length;
    const control = $('market-compare-float');
    control.style.removeProperty('display');
    control.hidden = scoped.length < 2;
    control.disabled = count < 2;
    control.textContent = 'Compare Selected (' + count + ')';
    const all = $('implement-compare-all');
    all.hidden = scoped.length < 2;
    all.textContent = 'Compare All in View (' + scoped.length + ')';
  }
  function showComparison(all = false) {
    const selected = scoped.filter(({row}) => all || compare.has(row.SKU)).map(({row}) => row);
    const column = selected.map(row => new Map([...rules.specValues(row).values()].map(({label, value}) => [label, value])));
    const labels = ['SKU', 'Price', ...new Set(column.flatMap(values => [...values.keys()]))];
    const content = node('div', '', {class: 'market-compare-scroll'});
    const table = node('table'), header = table.createTHead().insertRow(), body = table.createTBody();
    header.append(node('th', 'Specification', {scope: 'col'}), ...selected.map(row => node('th', row.Description || row.SKU, {scope: 'col'})));
    for (const label of labels) {
      const line = body.insertRow();
      line.append(node('th', label, {scope: 'row'}));
      selected.forEach((row, index) => {
        const value = label === 'SKU' ? row.SKU : label === 'Price' ? (unitPrice(row) > 0 ? price(unitPrice(row)) : 'Contact Us') : column[index].get(label);
        line.append(node('td', value || '—'));
      });
    }
    content.append(table);
    $('market-compare-content').replaceChildren(content);
    $('market-compare-dialog').showModal();
  }
  function enterBuild(row, section = '') {
    activeRow = row;
    history.replaceState(history.state, '', link({row}));
    const {checks} = check(row);
    const destination = link({row, build: true});
    destination.hash = section;
    if (!checks.length) { location.assign(destination); return; }
    $('fit-checks').replaceChildren(...checks.map(issue => node('li', issue)));
    $('continue-to-build').href = destination.href;
    $('fit-dialog').showModal();
  }
  function showBuild(row) {
    const fit = check(row);
    if (fit.excludes) return false;
    categoryPanel.hidden = true;
    layout.hidden = false;
    results.hidden = false;
    grid.hidden = true;
    results.querySelector('.market-results-actions').hidden = true;
    form.hidden = lookup.hidden = true;
    layout.querySelector('.market-sidebar').hidden = true;
    layout.querySelector('[data-mobile-filters-open]').hidden = true;
    app.classList.add('implement-build-mode');
    $('implement-build').hidden = false;
    browseNavigation(row.Description || row.SKU);
    resultsNav.querySelector('a').textContent = 'Back to Implements';
    resultsNav.querySelector('a').href = link({row}).href + '#implement-' + encodeURIComponent(row.SKU);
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
      setupLabel.append(setup, document.createTextNode('Optional dealer installation: ' + price(amount) + ' per item'));
      options.append(setupLabel);
    } else if (assembly === 'F' && amount > 0) card.append(node('p', 'Required dealer setup · ' + price(amount) + ' each'));
    const actions = node('div', '', {class: 'implement-filter-actions'});
    const add = node('button', 'Add to Cart', {type: 'submit', class: 'implement-primary'});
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
        document.getElementById('market-cart-count').textContent = items.reduce((total, entry) => total + (Number(entry.quantity) || 0), 0);
        $('cart-message').textContent = item.quantity + ' × ' + item.sku + ' added. View Cart to review your order.';
      } catch (error) {
        $('cart-message').textContent = error.message;
      }
    };
    card.append(options);
    if (!add.disabled) card.append(buildPayments(row, quantity, setup));
    $('build-content').replaceChildren(card);
    window.WEPViewedProduct = {brandId: 'YANMAR', sku: row.SKU, kind: 'builder'};
    window.dispatchEvent(new Event('wep:product-opened'));
    if (location.hash) $(location.hash.slice(1))?.scrollIntoView();
    return true;
  }
  function buildPayments(row, quantity, setup) {
    const section = node('div');
    const promotions = node('section', '', {id: 'implement-promotions'});
    const offers = node('div', 'Checking financing…', {role: 'status'});
    const quote = node('section', '', {id: 'wep-itemized-quote'});
    const total = node('p', 'Choose a quantity to check pricing.', {role: 'status'});
    promotions.append(node('h3', 'Promotions and financing'), offers);
    quote.append(node('h3', 'Out-the-Door Price'), total, button('Contact Us', () => showContact(row)));
    section.append(promotions, quote);
    let requestVersion = 0;
    async function update() {
      if (!quantity.checkValidity()) return;
      const version = ++requestVersion;
      const count = quantity.valueAsNumber;
      offers.textContent = 'Checking financing…';
      total.textContent = 'Checking out-the-door pricing…';
      const plans = count === 1 ? paymentPreview(row) :
        payments.programs('YANMAR', row.SKU, '', count).then(programs => ({programs})).catch(() => null);
      void plans.then(preview => {
        if (version !== requestVersion) return;
        offers.replaceChildren();
        if (!preview?.programs.length) {
          offers.textContent = preview ? 'No eligible financing is currently listed.' : 'Contact us to check financing.';
          return;
        }
        const list = node('ul');
        for (const program of preview.programs) {
          const expiration = payments.programExpirationLabel(program);
          list.append(node('li', Number(program.APR).toFixed(2) + '% for ' + program.TermMonths + ' months' +
            (expiration ? ' · ' + expiration : '') +
            (payments.programAllowsRebate(program) ? '' : ' · In lieu of customer rebate')));
        }
        offers.append(list, node('p', 'Contact us to confirm financing, including setup and freight.'));
      });
      try {
        const item = rules.cartRow(row, count, setup.checked, unitPrice(row));
        const response = await fetch('https://westendpower-configurator-api.westendpower-nm.workers.dev/marketplace-quote', {
          method: 'POST', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({items: [item], paymentMethod: 'cash', fulfillment: 'NEW_MILFORD', zip: ''})
        });
        const result = await response.json();
        if (version !== requestVersion) return;
        if (!response.ok || !result.ok || result.issues?.length || result.excludedFactoryFreight?.length ||
          typeof result.total !== 'number' || !Number.isFinite(result.total)) {
          total.textContent = result.excludedFactoryFreight?.length ? 'Factory freight must be confirmed before we can give an out-the-door price.' :
            'Contact us to confirm your out-the-door price.';
          return;
        }
        total.textContent = 'Cash / bank check at New Milford pickup · ' + price(result.total);
      } catch {
        if (version === requestVersion) total.textContent = 'Contact us to confirm your out-the-door price.';
      }
    }
    quantity.addEventListener('change', update);
    setup.addEventListener('change', update);
    void update();
    return section;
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
  $('fit-contact').onclick = () => showContact(activeRow);
  $('contact-back').onclick = () => $('contact-dialog').close();
  $('contact-dialog').addEventListener('close', () => { if (returnToFit) $('fit-dialog').showModal(); });

  function clearLookupPrompt() {
    $('lookup-status').hidden = true;
    $('lookup-prompt-fallback').hidden = true;
  }
  $('copy-lookup-prompt').onclick = async () => {
    const {brand, model} = tractor();
    const prompt = [
      'Find the official manufacturer specifications for tractor make ' + (brand || '[enter make]') +
        ', model ' + (model || '[enter model]') + '. Link to the manufacturer’s spec sheet or operator’s manual for this exact model.',
      'List engine HP, rear PTO HP, 3-point hitch category (including Limited Cat 1 if applicable), rear 3-point lift capacity in pounds measured 24 inches behind the hitch, and outside rear tire width in inches for the stated tire configuration.',
      'Keep engine HP separate from PTO HP. Use the rear 3-point lift rating at 24 inches. If a spec or configuration cannot be verified from the manufacturer, leave it blank and identify what is missing.'
    ].join('\n\n');
    const status = $('lookup-status');
    const fallback = $('lookup-prompt-fallback');
    try {
      await navigator.clipboard.writeText(prompt);
      fallback.hidden = true;
      status.textContent = 'Prompt copied. Paste it into ChatGPT or Gemini.';
    } catch {
      fallback.hidden = false;
      const field = $('lookup-prompt');
      field.value = prompt;
      field.select();
      status.textContent = 'Copy the selected prompt and paste it into ChatGPT or Gemini.';
    }
    status.hidden = false;
  };
  async function fillCatalogSpecs() {
    const version = ++lookupVersion;
    const {brand, model} = tractor();
    modelStatus.hidden = true;
    if (!model || model.replace(/[^a-z0-9]/gi, '').length < 2) return;
    let products;
    try {
      catalogProducts ??= loadProducts().catch(error => { catalogProducts = null; throw error; });
      products = await catalogProducts;
    } catch {
      if (version === lookupVersion) {
        modelStatus.textContent = 'Marketplace specs are unavailable. Enter your tractor specs manually.';
        modelStatus.hidden = false;
      }
      return;
    }
    if (version !== lookupVersion) return;
    const match = rules.findCatalogTractor(products, brand, model);
    if (!match) return;
    if (match.ambiguous) {
      modelStatus.textContent = 'Multiple brands match this model. Enter the tractor brand.';
    } else {
      const values = {brand: window.WESTEND_BRANDS?.[match.brandId]?.name || match.brand, ...match.specs};
      for (const [field, value] of Object.entries(values)) {
        if (form.elements[field].value || !value) continue;
        form.elements[field].value = value;
        autoSpecs.add(field);
      }
      const message = 'Marketplace specs found for ' + values.brand + ' ' + match.model + '.';
      modelStatus.textContent = match.conflicts.length ? message + ' Some specs vary by SKU. Enter the exact SKU or fill in the remaining fields.' : message;
      if (rows.length) render();
    }
    modelStatus.hidden = false;
  }
  form.addEventListener('input', event => {
    const {name} = event.target;
    autoSpecs.delete(name);
    if (name === 'brand' || name === 'model') {
      clearLookupPrompt();
      for (const field of autoSpecs) form.elements[field].value = '';
      autoSpecs.clear();
      void fillCatalogSpecs();
    }
    if (rows.length) render();
  });
  form.elements.fullWidth.addEventListener('change', render);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => {
    lookupVersion++;
    autoSpecs.clear();
    modelStatus.hidden = true;
    clearLookupPrompt();
    setTimeout(render, 0);
  });
  async function start() {
    const params = new URLSearchParams(location.search);
    for (const key of fields) if (params.has(key)) form.elements[key].value = params.get(key);
    for (const key of (params.get('autoSpecs') || '').split(',')) {
      if (catalogFields.includes(key) && form.elements[key].value) autoSpecs.add(key);
    }
    form.elements.fullWidth.checked = params.get('fullWidth') === '1';
    const categories = params.getAll('category').filter(Boolean);
    for (const type of categories.includes(allTypes) ? [allTypes] : categories) selectedTypes.add(type);
    search.value = params.get('q') || '';
    search.placeholder = 'Search implements, SKUs, or types…';
    app.querySelector('.market-shop-nav').hidden = true;
    const mobileToggle = layout.querySelector('[data-mobile-filters-open]');
    mobileToggle.textContent = 'Implement Types';
    mobileToggle.setAttribute('aria-controls', 'implement-type-filters');
    const mobileFilters = open => {
      document.body.classList.toggle('market-mobile-filters-open', open);
      mobileToggle.setAttribute('aria-expanded', String(open));
    };
    mobileFilters(false);
    mobileToggle.addEventListener('click', () => mobileFilters(true));
    layout.querySelectorAll('[data-mobile-filters-close]').forEach(element => {
      element.addEventListener('click', () => { mobileFilters(false); mobileToggle.focus(); });
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && document.body.classList.contains('market-mobile-filters-open')) {
        mobileFilters(false);
        mobileToggle.focus();
      }
    });
    results.prepend(resultsNav);
    $('market-context-panel').hidden = true;
    $('shop-carousel-pause').hidden = true;
    const intro = categoryPanel.querySelector('.shop-browse-intro');
    intro.replaceChildren(node('h1', 'Implements'));
    const compareSelected = $('market-compare-float');
    compareSelected.onclick = () => showComparison();
    const compareAll = button('Compare All in View', () => showComparison(true));
    compareAll.id = 'implement-compare-all';
    compareAll.className = 'market-compare-float';
    compareSelected.after(compareAll);
    $('market-compare-close').onclick = () => $('market-compare-dialog').close();
    const buildMode = params.get('build') === '1';
    $('market-clear').onclick = () => {
      search.value = '';
      if (buildMode) location.assign(link({categories: []}));
      else { render(); search.focus(); }
    };
    if (buildMode) search.addEventListener('keydown', event => {
      if (event.key === 'Enter') location.assign(link({categories: []}));
    });
    else search.addEventListener('input', render);
    typeOptions.addEventListener('change', event => {
      const {value, checked} = event.target;
      if (value === allTypes) selectedTypes.clear();
      else {
        selectedTypes.delete(allTypes);
        if (checked) selectedTypes.add(value);
        else selectedTypes.delete(value);
      }
      if (!selectedTypes.size) selectedTypes.add(allTypes);
      activeRow = null;
      render();
    });
    grid.addEventListener('click', event => {
      const action = event.target.closest('[data-implement-action]');
      const row = action && rows.find(item => item.SKU === action.closest('[data-key]')?.dataset.key);
      if (!row) return;
      if (action.dataset.implementAction === 'build') {
        if (action.href && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
        event.preventDefault();
        enterBuild(row, action.hash);
      }
      else if (action.dataset.implementAction === 'inventory') void showInventory(row);
      else showContact(row);
    });
    grid.addEventListener('change', event => {
      if (!event.target.matches('[data-compare]')) return;
      const sku = event.target.dataset.compare;
      if (event.target.checked) compare.add(sku);
      else compare.delete(sku);
      updateCompare();
    });
    document.getElementById('market-contact-launch').addEventListener('click', event => {
      event.stopImmediatePropagation();
      showContact(activeRow);
    }, true);
    app.querySelector('#we-shared-nav a[href*="contactus"]')?.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showContact(activeRow);
    });
    try {
      const items = JSON.parse(localStorage.getItem('wepCart') || '[]');
      if (Array.isArray(items)) $('market-cart-count').textContent = items.reduce((total, entry) => total + (Number(entry.quantity) || 0), 0) || '';
    } catch { /* The cart can still recover its storage on the cart page. */ }
    try {
      const response = await fetch('brands/yanmar/data/attachments.csv');
      if (!response.ok) throw Error('The implements catalog is unavailable.');
      rows = WEPBuildBuy.parseCSV(await response.text()).filter(rules.isImplement);
      if (!rows.length) throw Error('No implements are currently listed.');
      populateTypeFilters();
      activeRow = rows.find(row => row.SKU === params.get('sku')) || null;
      if (activeRow && !selectedTypes.size) selectedTypes.add(rules.category(activeRow));
      $('market-loading').hidden = true;
      app.hidden = false;
      if (params.get('build') === '1' && activeRow && showBuild(activeRow)) return;
      render();
      void fillCatalogSpecs();
      if (params.get('contact') === '1') showContact(activeRow);
      if (activeRow && location.hash) grid.querySelector('[data-key="' + CSS.escape(activeRow.SKU) + '"]')?.scrollIntoView();
    } catch (error) {
      $('market-loading').textContent = error.message;
    }
  }
  return start();
}
