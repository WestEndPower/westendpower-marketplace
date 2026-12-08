/* Manufacturer navigation for Marketplace shopping pages. */
(() => {
  'use strict';
  if(window.wepBrandNavigationReady)return;
  window.wepBrandNavigationReady=true;
  const market='https://westendpower.github.io/westendpower-marketplace/';
  const api='https://westendpower-configurator-api.westendpower-nm.workers.dev';
  const names={BILLYGOAT:'Billy Goat',GREENWORKS:'Greenworks',HONDA:'Honda',MITM:'Mi-T-M',REDMAX:'RedMax',STIHL:'STIHL',TORO:'Toro',YANMAR:'Yanmar'};
  const stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href=market+'universal/brand-navigation.css?v=20261208-brand-links-only';document.head.append(stylesheet);
  const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el;};
  function navLink(label,href){
    const link=text('a',label);
    link.href=href;
    return link;
  }
  const controllers=[];
  let profiles=[],loaded=false;
  function close(nav,keep){nav.querySelectorAll('details').forEach(menu=>{if(menu!==keep)menu.open=false;});}
  function wire(nav){
    if(nav.dataset.brandEventsReady)return;nav.dataset.brandEventsReady='1';
    nav.addEventListener('click',event=>{const summary=event.target.closest('summary');if(summary)close(nav,summary.parentElement);});
    nav.addEventListener('toggle',event=>{if(event.target.matches('details')&&event.target.open)close(nav,event.target);},true);
    document.addEventListener('click',event=>{if(!nav.contains(event.target))close(nav,null);});
    nav.addEventListener('keydown',event=>{if(event.key==='Escape'){const menu=event.target.closest('details');close(nav,null);menu?.querySelector('summary')?.focus();}});
  }
  function render(controller){
    const {nav}=controller;nav.replaceChildren();nav.classList.add('wep-brand-navigation');nav.setAttribute('aria-label','Shop by brand');
    const back=navLink('← Marketplace',market+'marketplace.html');
    back.addEventListener('click',event=>{event.preventDefault();controller.mode=false;nav.classList.remove('wep-brand-navigation');nav.setAttribute('aria-label','Site navigation');nav.replaceChildren(...controller.original);back.blur();nav.querySelector('a,summary')?.focus();});
    nav.append(back,navLink('Shop by Product',market+'shop-by-product.html'));
    for(const profile of profiles){
      const id=String(profile.id).toUpperCase(),label=names[id]||profile.name||id;
      const brandLink=navLink(label,market+'shop-by-brand.html?'+new URLSearchParams({brand:id}));
      if(location.pathname.endsWith('/shop-by-brand.html')&&new URLSearchParams(location.search).get('brand')===id){
        brandLink.setAttribute('aria-current','page');
      }

      nav.append(brandLink);
    }
    if(!loaded&&!profiles.length){const message=text('span','Loading brands…');message.setAttribute('role','status');nav.append(message);}
    const cart=navLink('Cart',market+'cart.html');
    cart.className='wep-cart';
    nav.append(
      navLink('Promotions',market+'promotions.html'),
      navLink('Contact','https://www.westendpower.com/contactus'),
      cart
    );
  }
  function refresh(){controllers.filter(c=>c.mode).forEach(render);}
  function applyProfiles(values){
    profiles=[...new Map((values||[]).filter(v=>v&&/^[A-Z0-9_-]+$/i.test(v.id)).map(v=>[v.id.toUpperCase(),v])).values()].sort((a,b)=>(names[a.id]||a.name||a.id).localeCompare(names[b.id]||b.name||b.id));refresh();
  }
  function start(){
    document.querySelectorAll('.wep-nav').forEach(nav=>{
      wire(nav);
      // Generated pages already have crawlable links rendered by the server.
      if(nav.hasAttribute('data-wep-brand-navigation'))return;
      const controller={nav,original:[...nav.childNodes],mode:false};controllers.push(controller);
      nav.addEventListener('click',event=>{
        const trigger=event.target.closest('a,summary');if(!trigger||controller.mode)return;
        const href=trigger.matches('a')?new URL(trigger.href):null;
        // Brand-specific links go straight to the selected brand's category grid.
        const anchor=href?.pathname.endsWith('/shop-by-brand.html')&&!href.searchParams.has('brand');
        if(!anchor&&!(trigger.matches('summary')&&trigger.closest('#wep-home-brands')))return;
        event.preventDefault();event.stopImmediatePropagation();controller.mode=true;render(controller);
      },true);
      // Published category pages retain the manufacturer menus used to reach them.
      if(location.pathname.endsWith('/shop-by-brand.html')||document.getElementById('wep-generated-page')){controller.mode=true;render(controller);}
    });
    if(!controllers.length)return;
    if(Array.isArray(window.WESTEND_PUBLISHED_BRANDS))applyProfiles(window.WESTEND_PUBLISHED_BRANDS);
    else (window.WEPReadMarketplaceCatalog?window.WEPReadMarketplaceCatalog(market+'data/marketplace-catalog.json'):fetch(market+'data/marketplace-catalog.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Catalog unavailable');return r.json();})).then(data=>{
      const active=src=>{const index=src.headers?.indexOf('Active');if(index<0)return false;return (src.rows||[]).some(row=>{let value;if(src.encoding==='sparse'){for(let i=0;i<row.length;i+=2)if(row[i]===index){value=row[i+1];break;}}else value=row[index];return /^(T|TRUE|Y|YES|1)$/i.test(String(value||'').trim());});};
      applyProfiles((data.productSources||[]).filter(active).map(src=>({id:src.brand,name:src.brand})));
    }).catch(async ()=>{
      try{
        const response=await fetch(api+'/pages/navigation.json',{cache:'no-store',credentials:'omit'});
        if(!response.ok)throw Error('Pages unavailable');
        const data=await response.json();
        if(!profiles.length&&Array.isArray(data.brands))applyProfiles(data.brands.map(brand=>({id:brand.id,name:brand.label})));
      }catch{
        // A catalog-ready event can still supply the manufacturer links.
      }finally{
        loaded=true;
        refresh();
      }
    });
    window.addEventListener('westend:catalog-ready',()=>{if(Array.isArray(window.WESTEND_PUBLISHED_BRANDS))applyProfiles(window.WESTEND_PUBLISHED_BRANDS);});
  }
  window.addEventListener('wep:shopping-shell-ready',start);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
