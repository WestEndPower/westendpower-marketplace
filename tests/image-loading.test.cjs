const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('only a prioritized card requests eager loading; remaining cards stay lazy and decode asynchronously',()=>{
 const window={};vm.runInNewContext(fs.readFileSync('universal/marketplace-card.js','utf8'),{window,document:{querySelector:()=>null},URL,URLSearchParams});
 const v={sku:'A',description:'Equipment',marketplaceRow:{ImageURL:'images/example.png'}},f={key:'A',brand:'HONDA',power:'Gas',category:'Generators',variants:[v]};
 const c={selectedPriceVariant:()=>v,selectedStock:()=>null,priceChoices:()=>[],stockHeaderMarkup:()=>'',sawHeaderBars:()=>'',cardFinanceMarkup:()=>'',paymentSelectionUrl:()=> 'https://example.test/product-options.html',promoInfo:()=>null,state:{compare:new Set()}};
 const first=window.WestEndMarketplaceCard.render(f,{...c,imagePriority:'high'});assert.match(first,/<img[^>]*loading="eager" fetchpriority="high" decoding="async"/);
 const later=window.WestEndMarketplaceCard.render(f,{...c,imagePriority:'auto'});assert.match(later,/<img[^>]*loading="lazy" decoding="async"/);assert.doesNotMatch(later,/fetchpriority="high"/);
});
test('equipment cards use explicit and STIHL SKU photos before showing a blank box labeled Coming Soon',()=>{
 let onError;
 const window={addEventListener:(name,listener)=>{if(name==='error')onError=listener;}};
 vm.runInNewContext(fs.readFileSync('universal/marketplace-card.js','utf8'),{window,document:{},URL,URLSearchParams});
 const sku='WB17 011 8300 US',skuPhoto='brands/stihl/images/Products/WB170118300.jpg',modelPhoto='brands/stihl/images/Products/MS661C-M.jpg';
 const v={sku,description:'Equipment',marketplaceRow:{ImageURL:'images/manual.jpg',Model:'MS 661 C-M'}};
 const family={key:'A',brand:'STIHL',power:'Gas',category:'Mowers',variants:[v]};
 const c={selectedPriceVariant:()=>v,selectedStock:()=>null,priceChoices:()=>[],stockHeaderMarkup:()=>'',sawHeaderBars:()=>'',cardFinanceMarkup:()=>'',paymentSelectionUrl:()=> 'https://example.test/product-options.html',promoInfo:()=>null,state:{compare:new Set()}};
 const render=()=>window.WestEndMarketplaceCard.render(family,c);
 assert.ok(render().includes('src="images/manual.jpg"'));
 assert.ok(render().includes('data-wep-photo-retries="'+skuPhoto+'|'+modelPhoto+'"'));
 const classes=new Set(),label={hidden:true,textContent:'Coming Soon'};
 let linkName='View product details for Equipment';
 const link={classList:{contains:name=>classes.has(name),add:name=>classes.add(name)},querySelector:()=>label,getAttribute:()=>linkName,setAttribute:(_,value)=>{linkName=value;}};
 const photo={tagName:'IMG',hasAttribute:()=>true,dataset:{wepPhotoRetries:skuPhoto+'|'+modelPhoto,wepOriginalImage:'images/manual.jpg'},parentElement:link,src:'images/broken-responsive.webp',remove(){this.removed=true;}};
 onError({target:photo});
 assert.equal(photo.src,'images/broken-responsive.webp');
 delete photo.dataset.wepOriginalImage;
 onError({target:photo});
 assert.equal(photo.src,skuPhoto);
 assert.equal(label.hidden,true);
 onError({target:photo});
 assert.equal(photo.src,modelPhoto);
 assert.equal(label.hidden,true);
 onError({target:photo});
 assert.equal(photo.removed,true);
 assert.equal(classes.has('wep-card-photo-placeholder'),true);
 assert.equal(label.hidden,false);
 assert.match(linkName,/Coming Soon$/);

 v.marketplaceRow.ImageURL='Model';
 assert.ok(render().includes('src="'+modelPhoto+'"'));
 assert.ok(render().includes('data-wep-photo-retries="'+skuPhoto+'"'));
 v.marketplaceRow.ImageURL='SKU';
 assert.ok(render().includes('src="'+skuPhoto+'"'));
 assert.ok(render().includes('data-wep-photo-retries="'+modelPhoto+'"'));
 delete v.marketplaceRow.ImageURL;
 assert.ok(render().includes('src="'+skuPhoto+'"'));
 for(const brand of ['TORO','YANMAR','HONDA','BILLYGOAT','REDMAX','GREENWORKS','MITM']){
  family.brand=brand;
  const missing=render();
  assert.match(missing,/class="market-image wep-card-photo-placeholder"/);
  assert.match(missing,/class="wep-card-photo-label">Coming Soon<\/span>/);
  assert.doesNotMatch(missing,/<img data-wep-card-photo/);
 }
 v.marketplaceRow.ImageURL='images/real.jpg';
 const real=render();
 assert.match(real,/src="images\/real.jpg"/);
 assert.match(real,/class="wep-card-photo-label" hidden>/);
 assert.doesNotMatch(real,/class="market-image wep-card-photo-placeholder"/);
});
for(const file of ['universal/marketplace.js','shop-by-product.html','shop-by-brand.html'])test(file+': priority follows the first filtered result after selections change',()=>{
 const source=fs.readFileSync(file,'utf8'),start=source.indexOf('  function card(f){'),end=source.indexOf('    const first=selectedPriceVariant(f)',start);
 let received;const box={window:{WestEndMarketplaceCard:{render:(_f,c)=>received=c}},DATA:{filtered:[{key:'A'},{key:'B'}]},state:{}};
 for(const key of ['selectedPriceVariant','priceChoices','pricePanel','selectedStock','stockHeaderMarkup','sawHeaderBars','cardFinanceMarkup','paymentSelectionUrl','promoInfo','money','currentPrice','inventoryMarkup','familyInventoryStatus','selectPackageVariant','refreshSelectedCard','selectedPriceQuantity','updateCartFloat','track','compactBaseVariant'])box[key]=()=>{};
 vm.runInNewContext(source.slice(start,end)+'}\nthis.card=card;',box);
 box.card({key:'A'});assert.equal(received.imagePriority,'high');box.card({key:'B'});assert.equal(received.imagePriority,'auto');
 box.DATA.filtered=[{key:'B'}];box.card({key:'B'});assert.equal(received.imagePriority,'high');
});
