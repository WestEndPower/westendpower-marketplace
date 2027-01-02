/* Shared shopping card. Selection, inventory and prices use existing catalog functions. */
(() => {
 'use strict';
 const clean=value=>String(value??'').trim();
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function skuOptionLabel(value){
  return clean(clean(value).match(/^[^()]+\(([^()]+)\)$/)?.[1]);
 }
 function skuOptionGroups(rows){
  const groups=new Map(),keys=new Map();
  for(const row of rows){
   const sku=clean(row.SKU).toUpperCase(),model=clean(row.Model).toUpperCase();
   if(!sku||sku==='STOP'||sku==='REFERENCE_ONLY'||!model||!skuOptionLabel(row.ProductType))continue;
   const brand=clean(row.BrandID||row.BrandName).toUpperCase();
   if(!brand)continue;
   const key='SKU-OPTIONS|'+JSON.stringify([brand,model,...[row.Category,row.SubCategory,row.PowerType].map(clean)]);
   if(!groups.has(key))groups.set(key,new Map());
   groups.get(key).set(row,sku);
  }
  for(const [key,group] of groups){
   if(new Set(group.values()).size>1)for(const row of group.keys())keys.set(row,key);
  }
  return keys;
 }
 function openSkuPicker(f,opener,options,select){
  const dialog=document.createElement('dialog');
  dialog.className='market-sku-dialog';
  dialog.setAttribute('aria-labelledby','market-sku-title');
  dialog.innerHTML='<h2 id="market-sku-title">Choose a '+escape(f.model)+' SKU</h2>'+
   '<div class="market-sku-options">'+options.map(({variant,price,availability,current},index)=>
    '<button type="button" data-sku-option="'+index+'"'+(current?' aria-current="true" autofocus':'')+'>'+
    '<strong>'+escape(skuOptionLabel(variant.type))+' · SKU '+escape(variant.sku)+'</strong>'+
    '<span>'+escape(price)+' · '+escape(availability)+'</span></button>').join('')+
   '</div><form method="dialog"><button type="submit">Close</button></form>';
  dialog.addEventListener('click',event=>{
   const button=event.target.closest('[data-sku-option]');
   if(button&&select(options[Number(button.dataset.skuOption)].variant))dialog.close();
  });
  dialog.addEventListener('close',()=>{
   dialog.remove();
   const next=opener.closest('.market-card')?.isConnected?opener:
    document.querySelector('[data-sku-picker="'+CSS.escape(f.key)+'"]');
   next?.focus({preventScroll:true});
  });
  document.body.append(dialog);
  dialog.showModal();
 }
 function expiration(value){
  const raw=clean(value);if(!raw)return '';
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(raw),date=match?new Date(+match[1],+match[2]-1,+match[3],12):new Date(raw);
  if(!Number.isFinite(date.getTime()))return '';
  return 'Expires '+['Jan.','Feb.','Mar.','Apr.','May','Jun.','Jul.','Aug.','Sept.','Oct.','Nov.','Dec.'][date.getMonth()]+' '+date.getDate()+', '+date.getFullYear();
 }
 function banner(variant,context){
  const promo=context.promoInfo(variant);if(!promo||!(promo.savings>0))return '';
  const amount=context.money(promo.savings).replace(/\.00$/,'');
  const heading=promo.type==='rebate'?amount+' Rebate':'Save '+amount,end=expiration(promo.end);
  return '<div class="market-offer-row market-savings-banner"><div class="market-offer-promo"><strong>'+escape(heading)+'</strong>'+(end?'<small>'+escape(end)+'</small>':'')+'</div></div>';
 }
 const photoComingSoon='Coming Soon';
 function photoCandidates(brand,value){
  const explicit=clean(value);
  if(!explicit||/^(?:SKU|MODEL)$/i.test(explicit))return [];
  if(clean(brand).toUpperCase()==='TORO'){
   const relative=explicit.replace(/\\/g,'/').replace(/^\.\//,'');
   if(/^images\//i.test(relative))return ['brands/toro/'+relative,explicit];
  }
  return [explicit];
 }
 function componentPhotoCandidates(brand,kind,sku,value){
  const brandKey=clean(brand).toLowerCase();
  const root=/^[a-z0-9-]+$/.test(brandKey)?'brands/'+brandKey+'/':'';
  const explicit=clean(value).replace(/\\/g,'/').replace(/^\.\//,'');
  const workbook=root&&/^images\//i.test(explicit)?[root+explicit]:photoCandidates(brand,value);

  const skuName=clean(sku);
  if(!root||!skuName||!['battery','charger'].includes(kind))return [...new Set(workbook)];
  const directories=new Set([kind==='battery'?'images/batteries':'images/chargers']);
  const workbookPath=explicit.match(/^(?:brands\/[^/]+\/)?(images\/[^?#]+)\/[^/?#]+$/i);
  if(workbookPath)directories.add(workbookPath[1]);
  directories.add(brandKey==='stihl'?'images/Products':'images/products');
  const files=[skuName,skuName.replace(/\s+/g,'')];
  const local=[...directories].flatMap(directory=>files.flatMap(file=>
   ['jpg','webp','png','jpeg'].map(extension=>root+directory+'/'+encodeURIComponent(file)+'.'+extension)));
  return [...new Set([...local,...workbook])];
 }
 function categoryPhotoMarkup(rows){
  const choices=rows.map(row=>photoCandidates(row.BrandID||row.BrandName,row.ImageURL)).filter(paths=>paths.length);
  if(!choices.length)return '<span>View equipment</span>';
  const [image,...retries]=choices[Math.floor(Math.random()*choices.length)];
  return '<img loading="lazy" src="'+escape(image)+'" alt="" data-wep-tile-photo'+
   (retries.length?' data-wep-photo-retries="'+escape(retries.join('|'))+'"':'')+'>'+
   '<span data-wep-tile-placeholder hidden>View equipment</span>';
 }
 // The responsive image handler retries its original first on the document.
 window.addEventListener?.('error',event=>{
  const photo=event.target;
  if(photo?.tagName!=='IMG'||photo.dataset.wepOriginalImage||
     !(photo.hasAttribute('data-wep-card-photo')||photo.hasAttribute('data-wep-tile-photo')))return;
  const link=photo.parentElement;
  const [retry,...remaining]=(photo.dataset.wepPhotoRetries||'').split('|');
  if(retry){
   photo.dataset.wepPhotoRetries=remaining.join('|');
   photo.src=retry;
   return;
  }
  const tile=photo.hasAttribute('data-wep-tile-photo');
  const label=link.querySelector(tile?'[data-wep-tile-placeholder]':'.wep-card-photo-label');
  if(!label)return;
  label.hidden=false;
  if(!tile){
   link.classList.add('wep-card-photo-placeholder');
   link.setAttribute('aria-label',link.getAttribute('aria-label')+' — '+label.textContent);
  }
  photo.remove();
 },true);
 const msrp=row=>Math.max(0,Number(clean(row?.MSRP).replace(/[$,]/g,''))||0);
 function render(f,context){
  const dealer=context.dealerOffer, implement=context.implement;
  if(dealer){
   // Scope the regular card's pricing and option handlers to the advertised dealer SKU.
   const family=f,refresh=context.refreshSelectedCard;
   const source=dealer.variant,price=msrp(source.marketplaceRow)||Math.max(0,Number(source.msrp)||0);
   const variant={...source,msrp:price,price,sale:0,rebate:0,packageItems:[],packageSavings:0,packageValue:0};
   f={...family,variants:[variant]};
   context={...context,selectedPriceVariant:()=>variant,selectedStock:()=>dealer.unit||null,
    paymentSelectionUrl:()=>dealer.url,promoInfo:()=>null,currentPrice:msrp,
    selectPackageVariant:()=>{},refreshSelectedCard:()=>refresh(family)};
  }
  const {selectedPriceVariant,priceChoices,pricePanel,selectedStock,stockHeaderMarkup,sawHeaderBars,cardFinanceMarkup,paymentSelectionUrl,state}=context;
  const skuOptionCard=Boolean(f.skuOptionGroup&&!dealer);
  const component=Boolean(f.componentType)||['batteries','chargers'].includes(state.shopMode);
  const equipment=window.WestEndEquipmentPackages;
  const includedBattery=!component&&equipment?.hasIncludedBattery?.(f,context);
  const battery=!component&&!includedBattery&&/battery/i.test(f.power)&&!equipment?.isUtilityVehicle?.(f);
  const packages=window.WestEndPackagePricing;
  const compact=clean(f.brand).toUpperCase()==='YANMAR'&&/^compact tractors?$/i.test(clean(f.category));
  if(component&&!implement)packages?.actions(f,context);
  if(battery)equipment?.render(f,context); // Clear any previous fallback context before battery initialization.
  const batteryMarkup=battery?packages?.render(f,context):null;
  const packageMarkup=component?null:dealer&&compact?context.compactPriceBoxes(f,selectedPriceVariant(f),true):
   batteryMarkup??equipment?.render(f,battery?{...context,emptyBattery:true}:context)??packages?.render(f,context)??null;
  const v=selectedPriceVariant(f),tool=(skuOptionCard?v:null)||(compact&&!dealer?context.compactBaseVariant?.(f,v,true):null)||(!component&&(equipment?.tool(f)||packages?.tool(f,context)))||v,heading=clean(tool.description)||clean(f.model)||clean(tool.sku),displaySku=compact?v.sku:tool.sku;
  let product='product.html?'+new URLSearchParams({brand:f.brand,sku:tool.sku||''});
  try{const url=new URL(clean(tool.marketplaceRow?.ProductURL||tool.productUrl||(!skuOptionCard&&f.productUrl)));if(['http:','https:'].includes(url.protocol))product=url.href;}catch{}
  if(implement)product=implement.tagUrl;
  const build=new URL(implement?.buildUrl||equipment?.buildUrl(f,context)||packages?.buildUrl(f,context)||paymentSelectionUrl(f));build.pathname=build.pathname.replace(/payment-options(?:\.html)?\/?$/,'product-options.html');
  const viewSku=build.searchParams.get('sku')||v.sku||displaySku;
  const assemblyRow=(f.variants||[]).find(variant=>variant.sku===viewSku)?.marketplaceRow||v.marketplaceRow;
  const assemblyFee=Number(clean(assemblyRow?.AssemblyAmount).replace(/[$,]/g,''));
  const assemblyOption=clean(assemblyRow?.AssemblyOption).toUpperCase();
  const assemblyNote=Number.isFinite(assemblyFee)&&assemblyFee>0&&(assemblyOption==='F'||assemblyOption==='T'&&!implement)
   ? '<small class="market-assembly-fee">'+escape((assemblyOption==='T'?'Optional dealer installation: ':'Required assembly: ')+context.money(assemblyFee)+' per item')+'</small>':'';
  const gas=!component&&/\b(?:gas|gasoline|petrol)\b/i.test(f.power);
  const equipmentTag=gas||includedBattery;
  const tagParams=new URLSearchParams({brand:f.brand,sku:(equipmentTag?viewSku:displaySku)||tool.sku||'',selected:viewSku});
  const cardOptions=build.searchParams.get('cardOptions');
  if((dealer||battery&&tool.chainsawBarTrial&&viewSku===displaySku)&&cardOptions&&cardOptions!=='[]')tagParams.set('cardOptions',cardOptions);
  if(dealer)tagParams.set('dealerSpecial','1');
  if(equipmentTag||dealer)for(const key of ['unit','inventoryId','stockChoice'])if(build.searchParams.has(key))tagParams.set(key,build.searchParams.get(key));
  const showroomAction=implement?'<button type="button" class="market-inventory-button" data-implement-action="inventory" title="Check implement inventory"><span aria-hidden="true">✓</span> Inventory</button>':dealer||battery||equipmentTag
   ? '<a href="price-tag.html?'+escape(tagParams)+'" target="_blank" rel="noopener" title="Open the printable showroom price tag">Price Tag</a>'
   : '<button type="button" class="market-inventory-button" data-pp-inventory title="Check tool and package inventory"><span aria-hidden="true">✓</span> Inventory</button>';
  const runtime=new URL(build);runtime.searchParams.set('view','runtime');
  const imageUrl=tool.marketplaceRow?.ImageURL||f.image;
  const [image,...retryImages]=component
   ? componentPhotoCandidates(f.brand,f.componentType,tool.sku,imageUrl)
   : photoCandidates(f.brand,imageUrl);
  const imageAttributes=image?window.WEPResponsiveImages?.attributes(image)||'':'';
  const imageLoading=context.imagePriority==='high'?'loading="eager" fetchpriority="high" decoding="async"':'loading="lazy" decoding="async"';
  const imageMarkup=image?'<img data-wep-card-photo src="'+escape(image)+'" alt="'+escape(heading)+'" '+imageLoading+' '+imageAttributes+
   (retryImages.length?' data-wep-photo-retries="'+escape(retryImages.join('|'))+'"':'')+'>':'';
  const photoMarkup=imageMarkup+'<span class="wep-card-photo-label"'+(image?' hidden':'')+'>'+photoComingSoon+'</span>';
  const packageSelected=/kit|package/i.test(v.type);
  const choices=dealer?[]:(selectedStock(f)||skuOptionCard)?[{label:packageSelected?'Package:':'MSRP:',v,variants:[v],isPackage:packageSelected}]:priceChoices(f);
  const specs=Object.entries(skuOptionCard||Object.values(v.specs||{}).some(clean)?v.specs||{}:f.specs||{}).filter(([,value])=>clean(value));
  if(battery){
   if(!document.querySelector('link[href*="build-buy.css"]')){const link=document.createElement('link');link.rel='stylesheet';link.href='universal/build-buy.css';document.head.append(link);}
   if(!window.WEPBuildBuy&&!document.querySelector('script[src*="build-buy-tools.js"]')){const script=document.createElement('script');script.src='universal/build-buy-tools.js';document.head.append(script);}
  }
  const promotion=context.state.promoOnly?window.WestEndPromotions:null;
  const labels=promotion&&context.state.promoView==='coming'?(f.variants||[]).filter(item=>item.marketplaceRow).flatMap(item=>promotion.offerLabels(item.marketplaceRow,'coming',context.DATA.promotionFinance||[])):[];
  const special=promotion?.messages[context.state.promoView];
  const promoNote=labels.length?'<div class="wep-promo-card-note">'+[...new Set(labels)].map(label=>'<p>'+escape(label)+'</p>').join('')+'<small>Current prices apply until the offer starts. Offers may not combine. See store for details.</small></div>':special?'<div class="wep-promo-card-note">'+escape(special)+' See store for details.</div>':'';
  const dealerPicker=dealer&&context.dealerOffers.length>1?'<label>Choose unit <select data-dealer-offer="'+escape(f.key)+'">'+
    context.dealerOffers.map((offer,index)=>'<option value="'+escape(offer.key)+'"'+(index===context.dealerOfferIndex?' selected':'')+'>'+
      escape([offer.variant.model||offer.variant.sku,offer.unit?.store||'Build / Order',offer.unit?'Unit '+(index+1):''].filter(Boolean).join(' · '))+'</option>').join('')+
    '</select></label>':'';
  const skuDisplay=skuOptionCard&&context.relevantVariants(f).length>1
   ? '<button type="button" class="market-sku-picker" data-sku-picker="'+escape(f.key)+'" aria-haspopup="dialog" aria-label="SKU '+escape(displaySku)+', choose another SKU">SKU: '+escape(displaySku)+' <span aria-hidden="true">▾</span></button>'
   : '<span>SKU: '+escape(displaySku)+(dealer||tool.chainsawBarTrial?'':sawHeaderBars(f))+'</span>';
  const implementAction=implement?'<button class="pp-add-cart" type="button" data-implement-action="'+(v.price>0?'build':'contact')+'" aria-label="'+(v.price>0?'Build &amp; Buy ':'Contact Us about ')+escape(heading)+'">'+(v.price>0?'🛒 Add':'Contact Us')+'</button>':'';
  return '<article class="market-card wep-blended-card wep-restored-card" data-key="'+escape(f.key)+'" data-brand="'+escape(clean(f.brand).toUpperCase())+'">'+
   '<header class="market-card-head"><h3><strong class="market-card-title" title="'+escape(heading)+'">'+escape(heading)+'</strong><div class="wep-card-sku">'+skuDisplay+stockHeaderMarkup(f,compact?v:tool,dealer)+'</div></h3></header>'+
   promoNote+'<div class="market-card-body"><div class="market-card-overview"><section class="market-card-left">'+
    '<div class="market-image-wrap">'+(dealer?'':banner(compact?v:equipment?.tool(f)||v,context))+'<a class="market-image'+(image?'':' wep-card-photo-placeholder')+'" href="'+escape(product)+'" target="_blank" rel="noopener noreferrer" title="View product details" aria-label="View product details for '+escape(heading)+(image?'':' — '+photoComingSoon)+'">'+photoMarkup+'</a><span class="wep-view-count" data-wep-view-brand="'+escape(f.brand)+'" data-wep-view-sku="'+escape(viewSku)+'" title="Recorded views of selected SKU '+escape(viewSku)+'" hidden></span></div>'+
   '</section>'+
   (specs.length?'<dl class="market-specs market-card-side-specs" tabindex="0" aria-label="Product specifications">'+specs.map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('')+'</dl>':'<div class="market-empty-specs" aria-hidden="true"></div>')+
   '</div>'+(window.WestEndPackagePricing?.warranty(tool.marketplaceRow||{})||'<div class="market-card-warranty" aria-hidden="true"></div>')+'<section class="market-buy">'+
    '<div class="market-price-lines">'+(packageMarkup??choices.map(choice=>pricePanel(choice.label,choice.v,choice.isPackage,f,choice.variants,true)).join(''))+assemblyNote+dealerPicker+'</div>'+
    '<div class="market-card-action-row">'+showroomAction+'<label class="market-compare-detail" title="Compare this product"><input type="checkbox" data-compare="'+escape(f.key)+'" '+(state.compare.has(f.key)?'checked':'')+'> <span>Compare</span></label>'+
    (battery||includedBattery?'<a href="'+escape(runtime.href)+'" title="View run and charge times" data-wep-runtime-brand="'+escape(f.brand)+'" data-wep-runtime-sku="'+escape(tool.sku)+'">Run Times</a>':'')+
    (implement?implementAction:dealer?packages?.actions(f,context,build.href)||'':component?'<button type="button" data-component-add="'+escape(f.key)+'" aria-label="Add selected component to cart">🛒 Add</button>':equipment?.actions(f,context)||window.WestEndPackagePricing?.actions(f,context)||'')+
    '</div><div class="market-card-after-actions"><span class="pp-cart-status" role="status" aria-live="polite"></span>'+
    (implement?(implement.notes||'')+(implement.finance||''):component&&!dealer?'':cardFinanceMarkup(f,build.href,Boolean(dealer)))+'</div></section></div></article>';
 }
 function financeMarkup(summary,links,{rebateNote=false,freightNote=false,money}){
  return '<div class="market-card-finance"><div class="market-card-finance-apr">'+escape(summary.aprLabel)+' for '+escape(summary.termMonths)+' Months</div>'+'<div class="market-card-finance-payment"><strong>'+money(summary.monthly)+'<span> per Month (est.)</span></strong></div>'+'<div class="market-card-finance-down"'+(summary.requiredDown>0?'':' aria-hidden="true"')+'>'+(summary.requiredDown>0?money(summary.requiredDown)+' required down':'&nbsp;')+'</div>'+((summary.expirationLabel||rebateNote)?'<div class="market-card-finance-note">'+escape(summary.expirationLabel||'')+(rebateNote?' <span class="market-card-finance-rebate">(In lieu of customer rebate)</span>':'')+'</div>':'')+(freightNote?'<div class="market-card-finance-note">Excludes factory freight pending confirmation</div>':'')+links+'</div>';
 }
 window.WestEndMarketplaceCard={render,categoryPhotoMarkup,financeMarkup,expiration,skuOptionGroups,openSkuPicker};
})();

