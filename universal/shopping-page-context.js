(() => {
  'use strict';
  let defaults;
  function update(category, brand) {
    if (document.getElementById('wep-generated-page')) return;
    const heading = document.querySelector('.market-brand-text h1');
    const description = document.querySelector('meta[name="description"]');
    if (!heading || !description) return;
    defaults ??= {title:document.title, heading:heading.textContent, description:description.content};
    if (!category) {
      document.title = defaults.title;
      heading.textContent = defaults.heading;
      description.content = defaults.description;
      return;
    }
    const label = [brand, category].filter(Boolean).join(' ');
    document.title = label + ' in New Milford & Danbury, CT | West End Power Equipment';
    heading.textContent = label;
    description.content = 'Compare ' + label + ' at West End Power Equipment in New Milford and Danbury, CT. Review specifications, current pricing and availability.';
  }
  window.WEPShoppingPageContext = {update};
})();
