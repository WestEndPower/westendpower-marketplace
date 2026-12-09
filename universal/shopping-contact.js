(() => {
  'use strict';
  const stores = {
    NM: {name: 'New Milford', call: '860-355-8722', text: '860-355-8722', email: 'sales@westendpower.com'},
    DA: {name: 'Danbury', call: '203-792-3030', text: '475-444-3901', email: 'dawepe@westendpower.com'}
  };
  const phone = value => '+1' + value.replace(/\D/g, '');
  function start() {
    const dialog = document.getElementById('market-contact-dialog');
    if (!dialog) return;
    const byId = id => document.getElementById('market-contact-' + id);
    const launcher = byId('launch'), select = byId('store'), title = byId('title');
    const question = byId('question'), text = byId('text'), email = byId('email'), call = byId('call');
    const defaultMethod = matchMedia('(pointer: coarse) and (max-width: 800px)').matches ||
      /Android|iPhone|iPod/i.test(navigator.userAgent) ? 'text' : 'email';
    dialog.querySelector('input[value="' + defaultMethod + '"]').checked = true;
    const chosen = () => stores[select.value] || stores.NM;
    function update() {
      const store = chosen();
      title.textContent = 'Contact West End Power - ' + store.name;
      text.textContent = store.text;
      text.href = 'sms:' + phone(store.text);
      email.textContent = store.email;
      email.href = 'mailto:' + store.email;
      call.textContent = 'Call Us: ' + store.call;
      call.href = 'tel:' + phone(store.call);
      call.setAttribute('aria-label', 'Call ' + store.name + ' at ' + store.call);
    }
    select.addEventListener('change', update);
    byId('close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { launcher.hidden = false; launcher.focus({preventScroll:true}); });
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    launcher.addEventListener('click', () => { dialog.showModal(); launcher.hidden = true; });
    byId('send').addEventListener('click', () => {
      const message = question.value.trim();
      if (!message) { question.focus(); return; }
      const content = encodeURIComponent(message + '\n\nMarketplace page: ' + location.href);
      const store = chosen();
      location.href = dialog.querySelector('input[name="market-contact-method"]:checked').value === 'text'
        ? 'sms:' + phone(store.text) + '?body=' + content
        : 'mailto:' + store.email + '?subject=West%20End%20Marketplace%20question&body=' + content;
    });
    update();
    launcher.hidden = false;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
