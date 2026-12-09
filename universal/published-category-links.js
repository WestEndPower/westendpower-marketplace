(() => {
  'use strict';
  const pagesOrigin = 'https://westendpower-configurator-api.westendpower-nm.workers.dev';
  let pending;

  function loadPages() {
    return pending ??= fetch(pagesOrigin + '/pages/navigation.json', {credentials: 'omit', cache: 'no-store'})
      .then(response => {
        if (!response.ok) throw new Error('Published pages unavailable');
        return response.json();
      })
      .then(data => {
        const brands = new Map();
        for (const brand of data.brands || []) {
          const categories = new Map();
          for (const page of brand.pages || []) {
            if (!page.category || categories.has(page.category)) continue;
            let url;
            try { url = new URL(page.url); } catch { continue; }
            const saved = /^\/pages\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(url.pathname);
            const catalog = '/pages/catalog/' + encodeURIComponent(brand.id) + '/' + encodeURIComponent(page.category);
            if (url.origin === pagesOrigin && (saved || url.pathname === catalog) && !url.username && !url.password && !url.search && !url.hash) {
              categories.set(page.category, url.href);
            }
          }
          brands.set(brand.id, categories);
        }
        return brands;
      })
      .catch(() => {
        pending = undefined;
        return new Map();
      });
  }

  function enhance(host) {
    if (!host.querySelector('[data-builder-brand]')) return;
    return loadPages().then(brands => {
      for (const card of host.querySelectorAll('[data-builder-brand]')) {
        const href = brands.get(card.dataset.builderBrand)?.get(card.dataset.builderCategory);
        if (!href) continue;
        for (const button of card.querySelectorAll('button.shop-tile-name, button.shop-subimage')) {
          const anchor = document.createElement('a');
          anchor.className = button.className;
          anchor.href = href;
          const label = button.getAttribute('aria-label');
          if (label) anchor.setAttribute('aria-label', label);
          const focused = document.activeElement === button;
          anchor.append(...button.childNodes);
          button.replaceWith(anchor);
          if (focused) anchor.focus({preventScroll: true});
        }
      }
    });
  }

  function enhanceResult(link, brand, category, fallback) {
    return loadPages().then(brands => {
      const destination = brands.get(brand)?.get(category);
      if (destination && link.getAttribute('href') === fallback) link.href = destination;
    });
  }

  window.WEPPublishedCategoryLinks = {enhance, enhanceResult};
})();
