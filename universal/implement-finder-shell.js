const response = await fetch('implements.html', {cache: 'no-cache'});
if (!response.ok) throw Error('The Implements filters could not be loaded.');
const source = new DOMParser().parseFromString(await response.text(), 'text/html');
const template = source.getElementById('implement-controls');
if (!template) throw Error('The Implements controls could not be loaded.');

const app = document.getElementById('market-app');
app.classList.add('implements-market');
const main = app.querySelector('.market-main');
const controls = document.importNode(template.content, true);
main.prepend(controls.querySelector('#tractor-specs'), controls.querySelector('#implement-build'));
app.append(controls);

const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = 'universal/implements.css?v=market-layout1';
document.head.append(style);

await import('./build-buy-tools.js');
await import('./implement-finder-rules.js');
await import('./implement-finder.js?v=market-layout1');
