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
filterHead.querySelector('h2').textContent = 'Find implements for your tractor';
sidebar.replaceChildren(filterHead, controls.querySelector('#tractor-specs'));
main.prepend(controls.querySelector('#implement-lookup'), controls.querySelector('#implement-build'));
app.append(controls);

const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = 'universal/implements.css?v=implement-stock1';
document.head.append(style);

await import('./build-buy-tools.js');
await import('./implement-finder-rules.js');
await import('./implement-finder.js?v=implement-stock1');
