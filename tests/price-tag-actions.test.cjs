'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(){
 const window={WEPKitComponents:require('../universal/package-components.js')},document={querySelector(){return null},createElement(){return {}},head:{append(){}}};
 let onChange;
 document.addEventListener=(event,listener)=>{if(event==='change')onChange=listener;};
 const stored=new Map();const context={window,document,URL,URLSearchParams,Intl,CSS:{escape:x=>x},CustomEvent:class{constructor(name){this.type=name;}},localStorage:{getItem:k=>stored.get(k)||'[]',setItem:(k,v)=>stored.set(k,v)}};window.dispatchEvent=()=>{};
 vm.runInNewContext(fs.readFileSync('universal/package-pricing.js','utf8'),context);
 vm.runInNewContext(fs.readFileSync('universal/marketplace-card.js','utf8'),context);
 const tool={sku:'TOOL',description:'Bare Blower',type:'Tool',price:100,msrp:100,marketplaceRow:{ProductURL:'https://manufacturer.example/blower',Warranty:'3 years'}};
 const kit={sku:'KIT',description:'Blower with battery and charger',type:'Kit',price:180,msrp:200,marketplaceRow:{}};
 const f={key:'blower',brand:'STIHL',model:'Blower',power:'Battery',variants:[tool,kit],specs:{Weight:'5 lb'}};
 let selected=kit;
 const c={selectedPriceVariant:()=>selected,selectedStock:()=>null,DATA:{batteries:[{SKU:'BAT',BatteryID:'AK30',MSRP:60},{SKU:'BAT2',BatteryID:'AK20',MSRP:50}],chargers:[{SKU:'CHG',ChargerID:'AL101',MSRP:40}],compatibility:[{ToolSKU:'TOOL',BatteryID1:'AK20'}],packages:[{ParentSKU:'KIT',BatterySKU1:'BAT',ChargerSKU1:'CHG'}]},currentPrice:r=>Number(r.MSRP),paymentSelectionUrl:()=>`https://dealer.example/payment-options.html?brand=STIHL&sku=${selected.sku}&quantity=1`,inventoryMarkup:()=>'',priceChoices:()=>[],pricePanel:()=>'',stockHeaderMarkup:()=>'',sawHeaderBars:()=>'',state:{compare:new Set()},promoInfo:()=>null,money:String,cardFinanceMarkup:()=>'',selectPackageVariant:(_,v)=>selected=v,refreshSelectedCard(){}};
 const pick=(kind,value)=>{
  const target={dataset:{ppPicker:kind},value,closest(selector){
   return selector==='[data-pp-picker]'?this:selector==='.wep-restored-card'?{dataset:{key:f.key}}:null;
  }};
  onChange({target});
 };
 c.selectedPriceQuantity=()=>1;c.updateCartFloat=()=>{};c.track=()=>{};return {window,document,f,c,stored,pick};
}
test('battery contents line always follows selected quantities and removed components',()=>{
 const {window,f,c}=fixture(),api=window.WestEndPackagePricing;
 c.DATA.packages[0].BatteryQty1=2;
 let html=api.render(f,c);assert.match(html,/pp-inclusion">Includes: 2 batteries · 1 charger<\/small>/);
 const host={dataset:{key:f.key}},click=(selector,dataset)=>api.handle({target:{closest(s){return s==='.wep-restored-card'?host:s===selector?{dataset,disabled:false}:null;}}});
 click('[data-pp-component]',{ppComponent:'charger',ppIndex:'0'});
 html=api.render(f,c);assert.match(html,/Includes: 2 batteries · Charger sold separately/);
 click('[data-pp-select]',{ppSelect:'tool'});
 html=api.render(f,c);assert.match(html,/pp-inclusion">Batteries and chargers sold separately<\/small>/);
 click('[data-pp-select]',{ppSelect:'package'});
 assert.match(api.render(f,c),/Includes: 2 batteries · Charger sold separately/);
});
test('one-battery kits and fixed stock retain a visible exact contents line',()=>{
 const {window,f,c}=fixture(),api=window.WestEndPackagePricing;
 assert.match(api.render(f,c),/pp-inclusion">Includes: 1 battery · 1 charger<\/small>/);
 c.selectedStock=()=>({selectionId:'stock'});c.DATA.packages[0].BatteryQty1=2;
 assert.match(api.inclusion(f,c),/Includes: 2 batteries · 1 charger/);
 c.selectPackageVariant(f,f.variants[0]);assert.match(api.inclusion(f,c),/Batteries and chargers sold separately/);
 c.selectPackageVariant(f,f.variants[1]);c.DATA.packages=[];assert.match(api.inclusion(f,c),/See product details/);
 f.power='Gas';assert.equal(api.inclusion(f,c),'');
});
test('battery saw dropdowns update the bar SKU and price without resetting compatible energy selections',()=>{
 const {window,f,c,stored,pick}=fixture(),api=window.WestEndPackagePricing;
 f.category='Chainsaws';
 f.variants=[14,16,18].map((size,i)=>({sku:'BAR'+size,description:'Saw w/'+size+'" Light',type:'Tool',price:100+10*i,msrp:100+10*i,marketplaceRow:{SortOrder:i,Active:'T'}}));
 c.DATA.packages=[];
 c.DATA.compatibility=f.variants.map(v=>({ToolSKU:v.sku,BatteryID1:'AK20',BatteryID2:'AK30',ChargerID1:'AL101',RecommendedBatteryID1:'AK30',RecommendedChargerID1:'AL101'}));
 c.selectPackageVariant(f,f.variants[0]);
 let html=window.WestEndMarketplaceCard.render(f,c);
 assert.match(html,/<strong>Bar Size<\/strong>/);assert.doesNotMatch(html,/Includes: 1 battery/);
 const host={dataset:{key:f.key}},click=(selector,dataset)=>api.handle({target:{closest(s){return s==='.wep-restored-card'?host:s===selector?{dataset,disabled:false}:null;}}});
 pick('ap','0');
 pick('bar','BAR16');
 html=window.WestEndMarketplaceCard.render(f,c);
 assert.match(html,/<option value="BAR16" selected>16″<\/option>/);
 assert.match(html,/\$110\.00/);assert.match(html,/\$200\.00/);
 assert.equal(c.selectedPriceVariant(f).sku,'BAR16');
 const builder=new URL(api.buildUrl(f,c));
 assert.equal(builder.searchParams.get('sku'),'BAR16');
 assert.deepEqual(JSON.parse(builder.searchParams.get('cardOptions')).map(p=>p.sku),['BAT2','CHG']);
 const tag=html.match(/href="(price-tag\.html[^"]+)"/)[1].replaceAll('&amp;','&');
 assert.equal(new URL(tag,builder).searchParams.get('cardOptions'),builder.searchParams.get('cardOptions'));
 click('[data-pp-add]',{});
 assert.deepEqual(JSON.parse(stored.get('wepCart')).map(item=>item.sku),['BAR16','BAT2','CHG']);
});
test('MSA 220 C-B shows the published Pro AP batteries even when compatibility uses the .0 ID form',()=>{
 const {parse}=require('../scripts/marketplace-sync.cjs');
 const read=name=>parse(fs.readFileSync('brands/stihl/data/'+name+'.csv','utf8')).rows;
 const {window,f,c,pick}=fixture(),api=window.WestEndPackagePricing;
 f.category='Chainsaws';f.model='MSA 220 C-B';
 f.variants=read('products').filter(row=>/^MA03 200 001[456]$/.test(row.SKU)).map(row=>({
  sku:row.SKU,description:row.Description,model:row.Model,type:row.ProductType,price:Number(row.MSRP),
  msrp:Number(row.MSRP),marketplaceRow:row
 }));
 c.DATA.batteries=read('batteries');c.DATA.chargers=read('chargers');
 c.DATA.compatibility=read('compatibility-runtime');c.DATA.packages=[];
 c.selectPackageVariant(f,f.variants[0]);
 api.render(f,c);
 const picker=(markup,kind)=>markup.match(new RegExp('data-pp-picker="'+kind+'"[^]*?<\\/select>'))[0];
 for(const sku of ['MA03 200 0015','MA03 200 0014','MA03 200 0016']){
  pick('bar',sku);
  const html=api.render(f,c);
  const labels=[...picker(html,'allpro').matchAll(/<option[^>]*>([^<]+)<\/option>/g)].map(match=>match[1]).sort();
  assert.deepEqual(labels,['Select','AP100.0P','AP200.0P','AP30.1','AP300.0P','AP300.0PC'].sort(),sku);
 }
 const first=api.render(f,c);
 const ap=picker(first,'ap').match(/<option value="(\d+)" selected>AP300S/)[1];
 const pro=picker(first,'allpro').match(/<option value="(\d+)">AP30\.1/)[1];
 pick('allpro',pro);
 const updated=api.render(f,c);
 assert.doesNotMatch(picker(updated,'ap'),/ selected>/);
 assert.match(picker(updated,'allpro'),/ selected>AP30\.1/);
 assert.deepEqual(JSON.parse(new URL(api.buildUrl(f,c)).searchParams.get('cardOptions')).filter(p=>p.type==='battery'),[
  {type:'battery',sku:'4850 400 6591',quantity:1}
 ]);
 pick('ap',ap);
 assert.doesNotMatch(picker(api.render(f,c),'allpro'),/ selected>/);
});
test('compact image rebate follows the exact selected factory SKU rather than the bare identity',()=>{
 const {window,f,c}=fixture();f.brand='YANMAR';f.category='Compact Tractors';f.power='Diesel';
 const bare=f.variants[0],loader=f.variants[1];bare.sku='TRACTOR';loader.sku='TRACTOR-L';
 window.WestEndEquipmentPackages={render:()=>null,tool:()=>bare,buildUrl:()=>'',actions:()=>''};
 c.compactBaseVariant=()=>bare;
 c.promoInfo=v=>({type:'rebate',savings:v.sku==='TRACTOR-L'?2400:500,end:'2026-12-31'});
 let html=window.WestEndMarketplaceCard.render(f,c);assert.match(html,/>2400 Rebate</);assert.doesNotMatch(html,/>500 Rebate</);
 c.selectPackageVariant(f,bare);html=window.WestEndMarketplaceCard.render(f,c);assert.match(html,/>500 Rebate</);assert.doesNotMatch(html,/>2400 Rebate</);
});
test('package cards keep bare-tool identity, link the image, and share compact actions',()=>{
 const {window,f,c}=fixture(),html=window.WestEndMarketplaceCard.render(f,c);
 assert.match(html,/SKU: TOOL/);assert.match(html,/data-wep-view-sku="KIT"/);assert.match(html,/title="Bare Blower"/);assert.match(html,/href="https:\/\/manufacturer.example\/blower"/);
 assert.ok(html.indexOf('3 years')<html.indexOf('market-buy'));
 assert.match(html,/href="price-tag\.html\?brand=STIHL&amp;sku=TOOL&amp;selected=KIT"[^>]*>Price Tag</);
 assert.doesNotMatch(html,/Check Inventory|> Inventory<|View Details|wep-card-build|data-pp-build/);
 assert.match(html,/data-pp-add/);assert.match(html,/>Run Times</);
});
test('gas cards open a price tag while diesel equipment retains inventory',()=>{
 const {window,f,c}=fixture();
 f.power='Gas';
 const gas=window.WestEndMarketplaceCard.render(f,c);
 assert.match(gas,/market-card-action-row"><a href="price-tag\.html/);
 assert.match(gas,/sku=KIT/);
 f.power='Diesel';
 const html=window.WestEndMarketplaceCard.render(f,c);
 assert.match(html,/market-card-action-row"><button[^>]+data-pp-inventory/);
 assert.doesNotMatch(html,/price-tag\.html/);
});
test('builder links use exact kit SKU or explicit changed components without adding to cart',()=>{
 const {window,document,f,c}=fixture(),api=window.WestEndPackagePricing;
 api.render(f,c);const kit=new URL(api.buildUrl(f,c));assert.equal(kit.searchParams.get('sku'),'KIT');assert.equal(kit.searchParams.get('cardOptions'),'[]');
 const host={dataset:{key:f.key}},button={dataset:{ppComponent:'battery',ppIndex:'0'},disabled:false};
 const target={closest(selector){return selector==='.wep-restored-card'?host:selector==='[data-pp-component]'?button:null;}};
 // Toggle the first battery; options are ordered by BatteryID.
 api.handle({target});const custom=new URL(api.buildUrl(f,c));assert.equal(custom.searchParams.get('sku'),'TOOL');
 const parts=JSON.parse(custom.searchParams.get('cardOptions'));assert.ok(parts.some(p=>p.sku==='BAT2'&&p.type==='battery'));assert.ok(parts.some(p=>p.sku==='CHG'&&p.type==='charger'));
});
for(const file of ['universal/marketplace.js','shop-by-product.html','shop-by-brand.html'])test(file+': pricing links differ only by quote anchor',()=>{
 const source=fs.readFileSync(file,'utf8'),start=source.indexOf('  function cardFinanceMarkup('),end=source.indexOf('\n  async function requestMarketplaceFinanceSummary',start);
 const sandbox={URL,DATA:{financeSummaryCache:new Map([['offer',{none:true}]])},financeSummaryKey:()=> 'offer',catalogBuildUrl:()=>'',esc:x=>x};vm.runInNewContext(source.slice(start,end)+';this.render=cardFinanceMarkup;',sandbox);
 const markup=sandbox.render({},'https://dealer.example/product-options.html?sku=TOOL&cardOptions=%5B%5D');const links=[...markup.matchAll(/href="([^"]+)"/g)].map(m=>new URL(m[1]));assert.equal(links.length,2);assert.equal(links[0].hash,'');assert.equal(links[1].hash,'#wep-itemized-quote');links[1].hash='';assert.equal(links[0].href,links[1].href);
});
test('custom card selection restores quantities, clears stale extras, and rejects incompatible components',()=>{
 const source=fs.readFileSync('universal/product-options.js','utf8'),start=source.indexOf('function restoreCardSelection('),end=source.indexOf('// Category photos',start);
 const make=(type,sku)=>({dataset:{type,sku},checked:true}),checks=[make('battery','BAT'),make('charger','CHG'),make('accessory','STALE')],saved=new Map(),inputs={};const nodes={'equipment-qty':{},'options-message':{}};
 const qs=new URLSearchParams({quantity:'2',cardOptions:JSON.stringify([{type:'battery',sku:'BAT',quantity:2}])});
 const sandbox={qs,sku:'TOOL',selectedBrand:'stihl',Date,JSON,URL,location:{href:'https://dealer.example/product-options.html?sku=TOOL&cardOptions=payload&quantity=2'},history:{replaceState(_,__,href){this.href=href;}},mainSetupSelected:()=>false,optionSetupSelected:()=>false,sessionStorage:{setItem:(k,v)=>saved.set(k,v)},$:id=>nodes[id],CSS:{escape:x=>x},document:{querySelector:s=>inputs[s]||=( {})}};
 vm.runInNewContext(source.slice(start,end)+';this.restore=restoreCardSelection;',sandbox);sandbox.restore(checks);
 const draft=JSON.parse(saved.values().next().value);assert.equal(draft.items[0].quantity,2);assert.equal(draft.items[1].quantity,4);assert.equal(checks[1].checked,false);assert.equal(checks[2].checked,false);assert.equal(new URL(sandbox.history.href).searchParams.has('cardOptions'),false);
 saved.clear();qs.set('cardOptions',JSON.stringify([{type:'battery',sku:'UNKNOWN',quantity:1}]));sandbox.restore(checks);assert.equal(saved.size,0);assert.match(nodes['options-message'].textContent,/no longer available/);
});
test('package comparison uses component MSRP and omits savings and MSRP labels',()=>{
 const {window,f,c}=fixture();f.variants[1].msrp=999;
 const html=window.WestEndPackagePricing.render(f,c);
 assert.match(html,/>STIHL Base Price:</);assert.doesNotMatch(html,/Package savings|MSRP|Sale/);
 const price=html.match(/class="pp-price-select pp-package-total"[\s\S]*?<\/button>/)[0];
 assert.match(price,/<del>\$200\.00<\/del>/);assert.match(price,/<strong>\$180\.00<\/strong>/);assert.doesNotMatch(price,/999/);
});
test('equal combined and package prices display one amount, and missing MSRP never invents a comparison',()=>{
 for(const missing of [false,true]){
  const {window,f,c}=fixture();f.variants[1].price=200;if(missing)c.DATA.batteries[0].MSRP='';
  const html=window.WestEndPackagePricing.render(f,c),price=html.match(/class="pp-price-select pp-package-total"[\s\S]*?<\/button>/)[0];
  assert.doesNotMatch(price,/<del>/);assert.equal((price.match(/\$200\.00/g)||[]).length,1);
 }
});
test('a complete promotional kit is selected before the image banner renders, ahead of cheaper nonpromotional kits',()=>{
 const {window,f,c}=fixture();
 f.variants.push({sku:'CHEAPER',type:'Kit',description:'Other kit',price:150,msrp:150});c.DATA.packages.push({ParentSKU:'CHEAPER',BatterySKU1:'BAT2',ChargerSKU1:'CHG'});
 c.promoInfo=v=>v.sku==='KIT'?{type:'sale',savings:20,end:'2026-12-31'}:null;
 const html=window.WestEndMarketplaceCard.render(f,c);
 assert.equal(c.selectedPriceVariant(f).sku,'KIT');assert.match(html,/data-pp-select="package" aria-pressed="true"/);assert.match(html,/Save 20/);
});

test('card selection adds priced required connection items once and carries them into the cart',()=>{
 const {window,f,c,stored}=fixture();c.DATA.componentSources={STIHL:{...c.DATA,requirements:[{ToolSKU:'TOOL',BatterySKU:'BAT2',RequiredType:'accessory',RequiredSKU:'CABLE',RequiredQty:1}],accessories:[{SKU:'CABLE',Description:'Full connection cable',MSRP:20}]}};
 const api=window.WestEndPackagePricing;api.render(f,c);const host={dataset:{key:f.key}},button={dataset:{ppComponent:'battery',ppIndex:'0'},disabled:false};
 const target={closest(s){return s==='.wep-restored-card'?host:s==='[data-pp-component]'?button:null;}};api.handle({target});
 const html=api.render(f,c);assert.match(html,/Required items included/);assert.equal(c.selectedPriceVariant(f).price,210);
 const add={closest(s){return s==='.wep-restored-card'?host:s==='[data-pp-add]'?{}:null;}};api.handle({target:add});
 const cart=JSON.parse(stored.get('wepCart'));assert.equal(cart.filter(r=>r.sku==='CABLE').length,1);assert.equal(cart.find(r=>r.sku==='CABLE').packageComponent,true);assert.equal(cart.reduce((n,r)=>n+r.itemPrice*r.quantity,0),210);
});

test('all shopping entries load component definitions before package card initialization',()=>{
 for(const file of ['marketplace.html','shop-by-product.html','shop-by-brand.html']){const html=fs.readFileSync(file,'utf8');assert.ok(html.indexOf('src="universal/package-components.js')<html.indexOf('src="universal/package-pricing.js'),file);}
});

test('nonpromotional kits and recommended custom packages are selected immediately without resetting customer changes',()=>{
 for(const listedKit of [true,false]){
  const {window,f,c}=fixture();
  if(!listedKit){f.variants=f.variants.slice(0,1);c.DATA.packages=[];c.DATA.compatibility=[{ToolSKU:'TOOL',BatteryID1:'AK20',ChargerID1:'AL101',RecommendedBatteryID1:'AK20',RecommendedChargerID1:'AL101'}];}
  const api=window.WestEndPackagePricing,html=api.render(f,c);
  assert.match(html,/data-pp-select="package" aria-pressed="true"/);
  assert.equal(c.selectedPriceVariant(f).sku,listedKit?'KIT':'TOOL');
  assert.equal(c.selectedPriceVariant(f).price,listedKit?180:190);
  assert.match(html,/>STIHL Base Price:</);assert.match(html,/<strong>\$100\.00<\/strong>/);
  const host={dataset:{key:f.key}},button={dataset:{ppSelect:'tool'}};
  api.handle({target:{closest(s){return s==='.wep-restored-card'?host:s==='[data-pp-select]'?button:null;}}});
  assert.match(api.render(f,c),/data-pp-select="tool" aria-pressed="true"/);
  assert.equal(c.selectedPriceVariant(f).sku,'TOOL');
 }
});

test('tractor card keeps the description fixed but shows the selected configuration SKU',()=>{
 const {window,f,c}=fixture();f.category='Compact Tractors';f.brand='YANMAR';f.power='Diesel';
 const base=f.variants[0];base.sku='SA325BI';base.description='Yanmar SA325BI Compact Tractor';
 f.variants[1].sku='SA325BI-L';f.variants[1].description='Yanmar SA325BI-L Compact Tractor';c.compactBaseVariant=(_,v,fixed)=>{assert.equal(fixed,true);return base;};
 const html=window.WestEndMarketplaceCard.render(f,c);
 assert.match(html,/SKU: SA325BI-L<\/span>/);assert.match(html,/title="Yanmar SA325BI Compact Tractor"/);assert.doesNotMatch(html,/title="Yanmar SA325BI-L Compact Tractor"/);
 assert.equal(c.selectedPriceVariant(f).sku,'SA325BI-L');
});

test('header availability retains exact tractor and selected battery package contents',()=>{
 for(const compact of [true,false]){
  const {window,document,f,c}=fixture(),dialogs=[],seen=[];
  if(compact){f.category='Compact Tractors';f.power='Diesel';}
  document.body={append(dialog){dialogs.push(dialog);}};
  document.createElement=()=>({setAttribute(){},querySelector(){return {};},addEventListener(){},showModal(){}});
  c.inventoryStatus=(_,variant)=>{seen.push(variant.sku);return {locations:[{name:'New Milford',phone:'8605550100'}]};};
  window.WestEndPackagePricing.actions(f,c);
  const host={dataset:{key:f.key}},check={dataset:{stockLabel:'Check Availability'},focus(){}};
  const target={closest(selector){return selector==='.wep-restored-card'?host:selector==='[data-pp-inventory]'?check:null;}};
  window.WestEndPackagePricing.handle({target});
  const html=decodeURIComponent(dialogs[0].innerHTML);
  assert.match(html,/<h2>Check Availability<\/h2>/);
  if(compact){
   assert.deepEqual(seen,['KIT']);
   assert.doesNotMatch(html,/SKU: TOOL/);
  }else{
   assert.deepEqual(seen,['TOOL']);
   assert.match(html,/SKU: TOOL/);
   assert.match(html,/SKU: BAT\)/);
   assert.match(html,/SKU: CHG\)/);
  }
 }
});

test('battery series tabs show one family at a time and preserve package selection until a model is clicked',()=>{
 const {window,f,c}=fixture(),api=window.WestEndPackagePricing;
 c.DATA.batteries=[{SKU:'BAT',BatteryID:'AP300S',MSRP:60},{SKU:'PRO',BatteryID:'AP20.1',MSRP:70},{SKU:'PRO2',BatteryID:'AP100.0P',MSRP:80}];
 c.DATA.compatibility=[{ToolSKU:'TOOL',BatteryID1:'AP300S',BatteryID2:'AP20.1',BatteryID3:'AP100.0P'}];
 let html=api.render(f,c);assert.match(html,/>AP Series<\/button>/);assert.match(html,/>Pro AP Series<\/button>/);assert.match(html,/>AP300S<\/button>/);assert.doesNotMatch(html,/>AP20\.1<\/button>/);
 c.refreshSelectedCard=()=>{html=api.render(f,c);};const before=c.selectedPriceVariant(f).sku;
 api.handle({target:{closest:s=>s==='.wep-restored-card'?{dataset:{key:f.key}}:s==='[data-pp-series]'?{dataset:{ppSeries:'PRO AP Series'}}:null}});
 assert.equal(c.selectedPriceVariant(f).sku,before);assert.match(html,/>AP20\.1<\/button>/);assert.match(html,/>AP100\.0P<\/button>/);assert.doesNotMatch(html,/>AP300S<\/button>/);assert.match(html,/pp-energy-heading">Chargers/);
});

test('BGA86 retains its published AP300S kit when the unit feed has no battery record',()=>{
 const {window,f,c}=fixture(),{parse}=require('../scripts/marketplace-sync.cjs');
 const source=Object.fromEntries(['products','batteries','chargers','packages','compatibility-runtime'].map(name=>[name,parse(fs.readFileSync('brands/stihl/data/'+name+'.csv','utf8')).rows]));
 f.model='BGA 86';f.variants=source.products.filter(r=>r.Model==='BGA 86'&&r.Active==='T').map(r=>({sku:r.SKU,model:r.Model,type:r.ProductType,price:Number(r.MSRP),msrp:Number(r.MSRP),marketplaceRow:r}));
 c.DATA={...source,compatibility:source['compatibility-runtime'],inventoryByBrand:new Map([['STIHL',Object.assign(new Map([['MOWER',{quantity:1}]]),{loaded:true})]])};
 const html=window.WestEndPackagePricing.render(f,c);
 assert.equal(c.selectedPriceVariant(f).sku,'BA02 211 0000 US');assert.equal(c.selectedPriceVariant(f).price,609.99);
 assert.match(html,/data-pp-series="AP \/ AR Series" aria-pressed="true"/);
 assert.match(html, /aria-pressed="true"[^>]*title="Click to remove AP300S"/);
 assert.match(html, /aria-pressed="true"[^>]*title="Click to remove AL301"/);
});

for(const brand of ['STIHL','GREENWORKS'])test(brand+': recommended custom battery sets the initial series, price, builder and cart',()=>{
 const {window,f,c,stored}=fixture(),api=window.WestEndPackagePricing;
 f.brand=brand;f.variants=f.variants.slice(0,1);
 const first=brand==='STIHL'?'AP300S':'82BD250',recommended=brand==='STIHL'?'AP300P':'CORE530',group=brand==='STIHL'?'PRO AP Series':'CORE Series';
 c.DATA.componentSources={[brand]:{batteries:[{SKU:'BAT-A',BatteryID:first,MSRP:60},{SKU:'BAT-B',BatteryID:recommended,MSRP:70}],chargers:[{SKU:'CHG',ChargerID:'AL101',MSRP:40}],packages:[],compatibility:[{ToolSKU:'TOOL',BatteryID1:first,BatteryID2:recommended,ChargerID1:'AL101',RecommendedBatteryID1:recommended,RecommendedChargerID1:'AL101'}]}};
 let html=api.render(f,c);assert.equal(c.selectedPriceVariant(f).price,210);
 assert.ok(html.includes('data-pp-series="'+group+'" aria-pressed="true"'));
 if(brand==='GREENWORKS'){assert.match(html,/>82BD Series<\/button>/);assert.match(html,/>Core Series<\/button>/);}
 const parts=JSON.parse(new URL(api.buildUrl(f,c)).searchParams.get('cardOptions'));assert.ok(parts.some(p=>p.sku==='BAT-B'));assert.ok(parts.some(p=>p.sku==='CHG'));
 const host={dataset:{key:f.key}};api.handle({target:{closest:s=>s==='.wep-restored-card'?host:s==='[data-pp-add]'?{}:null}});
 const cart=JSON.parse(stored.get('wepCart'));assert.ok(cart.some(p=>p.sku==='BAT-B'));assert.equal(cart.reduce((n,p)=>n+p.quantity*p.itemPrice,0),210);
 // Removing the recommended battery stays removed on subsequent renders.
 const button=html.match(/data-pp-component="battery" data-pp-index="(\d+)" aria-pressed="true"/);assert.ok(button);
 api.handle({target:{closest:s=>s==='.wep-restored-card'?host:s==='[data-pp-component]'?{dataset:{ppComponent:'battery',ppIndex:button[1]},disabled:false}:null}});
 html=api.render(f,c);assert.equal(c.selectedPriceVariant(f).price,140);assert.doesNotMatch(html,/data-pp-component="battery"[^>]*aria-pressed="true"/);
});

test('explicit zero-stock battery records override published stock and keep stock-only batteries hidden',()=>{
 const {window,f,c}=fixture();f.variants=f.variants.slice(0,1);c.DATA.packages=[];
 c.DATA.batteries=[{SKU:'BAT',BatteryID:'AP300S',MSRP:60,SellRemainingStockOnly:'T',QtyNewMilford:'1'},{SKU:'NEW',BatteryID:'AP300P',MSRP:70}];
 c.DATA.compatibility=[{ToolSKU:'TOOL',BatteryID1:'AP300S',BatteryID2:'AP300P',ChargerID1:'AL101',RecommendedBatteryID1:'AP300S',RecommendedChargerID1:'AL101'}];
 c.DATA.inventoryByBrand=new Map([['STIHL',Object.assign(new Map([['BAT',{quantity:0}]]),{loaded:true})]]);
 assert.doesNotMatch(window.WestEndPackagePricing.render(f,c),/>AP300S<\/button>/);
});
for(const path of ['universal/marketplace.js','shop-by-product.html','shop-by-brand.html'])test(path+': no financing leaves price links without an empty panel',()=>{
 const src=fs.readFileSync(path,'utf8'),a=src.indexOf('  function cardFinanceMarkup('),b=src.indexOf('\n  }',a)+4,fn=src.slice(a,b).replace('  function cardFinanceMarkup','function cardFinanceMarkup');
 const result=vm.runInNewContext(fn+';cardFinanceMarkup({brand:"STIHL"},"https://dealer.example/product-options.html")',{financeSummaryKey:()=> 'STIHL|SKU|1',URL,esc:x=>x,DATA:{financeSummaryCache:new Map([['STIHL|SKU|1',{none:true}]])},requestMarketplaceFinanceSummary(){}});
 assert.match(result,/View All Promotions/);assert.match(result,/Out-the-Door Price/);assert.doesNotMatch(result,/market-card-finance|market-payment-options-only|Updating financing/);
});

