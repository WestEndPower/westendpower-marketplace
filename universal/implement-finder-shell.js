const response = await fetch('implements.html', {cache: 'no-cache'});
if (!response.ok) throw Error('The Implements filters could not be loaded.');
const source = new DOMParser().parseFromString(await response.text(), 'text/html');
const template = source.getElementById('implement-controls');
if (!template) throw Error('The Implements controls could not be loaded.');

const app = document.getElementById('market-app');
app.classList.add('implements-market');
const main = app.querySelector('.market-main');
const controls = document.importNode(template.content, true);
const sidebar = app.querySelector('.market-sidebar');
const filterHead = sidebar.querySelector('.market-mobile-filter-head');
sidebar.id = 'implement-type-filters';
const filterHeading = filterHead.querySelector('h2');
filterHeading.id = 'implement-types-heading';
filterHeading.textContent = 'Implement Types';
sidebar.setAttribute('aria-labelledby', filterHeading.id);
sidebar.removeAttribute('aria-label');
sidebar.replaceChildren(filterHead, controls.querySelector('#implement-type-options'));
app.querySelector('.market-layout').before(controls.querySelector('#tractor-specs'), controls.querySelector('#implement-lookup'));
main.prepend(controls.querySelector('#implement-build'));
app.append(controls);

const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = 'universal/implements.css?v=tractor-catalog-lookup1';
document.head.append(style);

await import('./build-buy-tools.js');
await import('./implement-finder-rules.js?v=tractor-catalog-lookup1');
const {default: startImplementFinder} = await import('./implement-finder.js?v=tractor-catalog-lookup1');
export {startImplementFinder};
