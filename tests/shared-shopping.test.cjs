const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function compact(hasRefine=true){const listeners={},window={},document={addEventListener:(event,fn)=>listeners[event]=fn,querySelector:()=>hasRefine};vm.runInNewContext(fs.readFileSync('universal/compact-filters.js','utf8'),{window,document,queueMicrotask});return {api:window.WEPCompactFilters,listeners};}
test('compact groups replace the second row without dropping selected Series, Use, deck or power',()=>{
 const {api,listeners}=compact(),state={seriesFilter:'TimeCutter',use:'Residential',deck:'42',power:'Gas'},host={innerHTML:'',contains:()=>true};
 const rows=[{Series:'TimeCutter',Use:'Residential',CuttingWidth:'42',PowerType:'Gas'},{Series:'TITAN',Use:'Residential',CuttingWidth:'48',PowerType:'Gas'}];
 const context={rows,state,hosts:[host],matches:()=>true,changed:()=>api.render(context)};api.render(context);
 const click=(dataset)=>listeners.click({target:{closest:selector=>selector==='[data-compact-group]'&&dataset.compactGroup?{dataset}:selector==='[data-compact-choice]'&&dataset.compactChoice?{dataset}:null},preventDefault(){}});
 click({compactGroup:'series'});assert.match(host.innerHTML,/aria-label="Series options"/);
 click({compactGroup:'deck'});assert.doesNotMatch(host.innerHTML,/aria-label="Series options"/);assert.match(host.innerHTML,/aria-label="Deck Size options"/);
 click({compactChoice:'deck',value:'48'});assert.equal(state.deck,'48');assert.equal(state.seriesFilter,'TimeCutter');assert.equal(state.use,'Residential');assert.equal(state.power,'Gas');
 click({compactGroup:'deck'});assert.doesNotMatch(host.innerHTML,/wep-filter-options/);
 assert.equal(api.deckValue({'SpecLabel4':'Mower Deck',SpecValue4:'42" Stamped'}),'42" Stamped');
});
test('compact options hide incompatible choices while keeping selected values available to clear',()=>{
 const {api,listeners}=compact(),state={use:'Residential',power:'Gas'},host={innerHTML:'',contains:()=>true};
 const rows=[{Use:'Residential',PowerType:'Gas'},{Use:'Commercial',PowerType:'Battery'},{Use:'Commercial',PowerType:'Diesel'}];
 const context={rows,state,hosts:[host],matches:(r,o)=>
  (o.ignoreUse||!state.use||r.Use===state.use)&&(o.ignorePower||!state.power||r.PowerType===state.power),changed:()=>api.render(context)};
 api.render(context);
 listeners.click({target:{closest:selector=>selector==='[data-compact-group]'?{dataset:{compactGroup:'power'}}:null},preventDefault(){}});
 assert.match(host.innerHTML,/data-value="Gas"/);
 assert.doesNotMatch(host.innerHTML,/data-value="(?:Battery|Diesel)"/);
 state.use='Commercial';api.render(context);
 assert.match(host.innerHTML,/data-value="Battery"/);assert.match(host.innerHTML,/data-value="Diesel"/);
 assert.match(host.innerHTML,/data-value="Gas"/);assert.equal(state.power,'Gas');
});
test('all five top controls remain visible even without matches while retaining selections',()=>{
 const {api,listeners}=compact(),state={use:'Residential',seriesFilter:'TimeCutter',deck:'42',power:'Gas'},host={innerHTML:'',contains:()=>true};
 const rows=[{Use:'Residential',Series:'TimeCutter',CuttingWidth:'42',PowerType:'Gas'},{Use:'Commercial',Series:'TimeCutter',CuttingWidth:'42',PowerType:'Gas'}];
 const context={rows,state,hosts:[host],matches:(r,o)=>(o.ignoreUse||!state.use||r.Use===state.use),changed:()=>api.render(context)};api.render(context);
 assert.ok(host.innerHTML.indexOf('>Residential</button>')<host.innerHTML.indexOf('>Commercial</button>'));
 assert.ok(host.innerHTML.indexOf('>Commercial</button>')<host.innerHTML.indexOf('data-compact-group="series"'));
 assert.match(host.innerHTML,/Power Type/);assert.doesNotMatch(host.innerHTML,/data-compact-group="use"/);
 const click=dataset=>listeners.click({target:{closest:s=>s==='[data-compact-group]'&&dataset.compactGroup?{dataset}:s==='[data-compact-choice]'&&dataset.compactChoice?{dataset}:null},preventDefault(){}});
 click({compactGroup:'series'});click({compactChoice:'use',value:'Commercial'});
 assert.equal(state.use,'Commercial');assert.equal(state.seriesFilter,'TimeCutter');assert.equal(state.deck,'42');assert.equal(state.power,'Gas');assert.match(host.innerHTML,/Series options/);
 click({compactChoice:'use',value:'Commercial'});assert.equal(state.use,'');assert.match(host.innerHTML,/>Residential<\/button>/);assert.match(host.innerHTML,/>Commercial<\/button>/);
 state.seriesFilter='';state.deck='';state.power='';context.rows=[{Use:'Residential'}];api.render(context);
 assert.match(host.innerHTML,/>Commercial<\/button>/);
 context.rows=[];api.render(context);
 assert.match(host.innerHTML,/>Residential<\/button>/);assert.match(host.innerHTML,/>Commercial<\/button>/);
 for(const id of ['series','deck','power'])assert.match(host.innerHTML,new RegExp('data-compact-group="'+id+'"'));
 click({compactGroup:'power'});assert.match(host.innerHTML,/All Power Types/);assert.doesNotMatch(host.innerHTML,/data-value="(?:Battery|Diesel|Gas)"/);
});
test('Series follows the earliest workbook SortOrder per series including generated-page rows',()=>{
 const {api,listeners}=compact(),host={innerHTML:'',contains:()=>true};
 const rows=[{Series:'2000 Series',SortOrder:'1',__wepWorkbookSortOrder:'326'},{Series:'TimeCutter',SortOrder:'99',__wepWorkbookSortOrder:'203'},{Series:'TimeCutter',SortOrder:'100',__wepWorkbookSortOrder:'199'},{Series:'TITAN',SortOrder:'2',__wepWorkbookSortOrder:'222'},{Series:'TimeCutter Max',SortOrder:'3',__wepWorkbookSortOrder:'209'},{Series:'Unranked',SortOrder:''}];
 api.render({rows,state:{},hosts:[host],matches:()=>true,changed(){}});
 listeners.click({target:{closest:s=>s==='[data-compact-group]'?{dataset:{compactGroup:'series'}}:null},preventDefault(){}});
 const ordered=[...host.innerHTML.matchAll(/data-compact-choice="series" data-value="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(ordered,['TimeCutter','TimeCutter Max','TITAN','2000 Series','Unranked']);
});
test('brand changes refresh the open filter choices after the shopping handler updates state',async()=>{
 const {api,listeners}=compact(),state={brand:'TORO'},host={innerHTML:'',contains:()=>true};
 const context={rows:[{BrandID:'TORO',Series:'TimeCutter'},{BrandID:'STIHL',Series:'RZ'}],state,hosts:[host],matches:r=>r.BrandID===state.brand,changed(){}};api.render(context);
 listeners.click({target:{closest:s=>s==='[data-compact-group]'?{dataset:{compactGroup:'series'}}:null},preventDefault(){}});
 assert.match(host.innerHTML,/data-value="TimeCutter"/);
 listeners.change({target:{matches:()=>true}});state.brand='STIHL';await Promise.resolve();
 assert.match(host.innerHTML,/data-value="RZ"/);assert.doesNotMatch(host.innerHTML,/data-value="TimeCutter"/);
});
test('generated pages scope by brand and SKU, retain saved order, and preserve sale-date projections in preview',()=>{
 const window={},data={preview:true,query:'brand=TORO&use=Residential',products:[{brand:'TORO',sku:'B',stock:1,discontinued:true,msrp:1000,price:900,saleActive:true,rebate:50},{brand:'TORO',sku:'A',msrp:2000,price:2000,rebate:0}]};
 vm.runInNewContext(fs.readFileSync('universal/generated-catalog.js','utf8'),{window,URLSearchParams,document:{getElementById:()=>({textContent:JSON.stringify(data)})}});
 const rows=window.WEPGeneratedCatalog.products([{BrandID:'TORO',SKU:'A'},{BrandID:'OTHER',SKU:'B'},{BrandID:'TORO',SKU:'B',SortOrder:'326'},{BrandID:'TORO',SKU:'EXCLUDED'}]);
 assert.equal(rows[0].__wepWorkbookSortOrder,'326');
 assert.equal(rows.length,2);assert.equal(rows[0].SKU,'B');assert.equal(rows[0].Active,'T');assert.equal(rows[0].SellRemainingStockOnly,'T');assert.equal(rows[0].SalePrice,'900');assert.equal(rows[0].RebateToCustomer,'50');assert.equal(rows[0].SaleStartDate,'');
 const p=window.WEPGeneratedCatalog.params('?use=Commercial&spec.B1-Engine=X&spec.B1-Engine=Y');assert.equal(p.get('brand'),'TORO');assert.equal(p.get('use'),'Commercial');assert.equal(p.getAll('spec.B1-Engine').length,2);
});
test('preview filtering and Clear retain the saved page slug and selected preview date across reloads',()=>{
 const window={location:{search:'?slug=toro-zero-turns-residential&date=2026-12-01'}},data={preview:true,query:'brand=TORO&category=Mowers&use=Residential',products:[]};
 vm.runInNewContext(fs.readFileSync('universal/generated-catalog.js','utf8'),{window,URLSearchParams,document:{getElementById:()=>({textContent:JSON.stringify(data)})}});
 const api=window.WEPGeneratedCatalog,query=api.preserveContext(new URLSearchParams('brand=TORO&deck=42'));
 assert.equal(query.get('slug'),'toro-zero-turns-residential');assert.equal(query.get('date'),'2026-12-01');assert.equal(query.get('deck'),'42');
 assert.equal(query.get('use'),'');assert.equal(api.params('?'+query).get('use'),'');
 const allBrands=api.preserveContext(new URLSearchParams('use=Commercial'));assert.equal(allBrands.get('brand'),'');assert.equal(api.params('?'+allBrands).get('brand'),'');
 const cleared=new URL(api.resetURL('/webpage-builder/preview'),'https://dealer.test');
 assert.equal(cleared.searchParams.get('slug'),'toro-zero-turns-residential');assert.equal(cleared.searchParams.get('date'),'2026-12-01');assert.equal(cleared.searchParams.has('deck'),false);
 assert.equal(api.params(cleared.search).get('use'),'Residential');
 for(const path of ['universal/marketplace.js','shop-by-product.html','shop-by-brand.html']){
  const source=fs.readFileSync(path,'utf8');assert.match(source,/WEPGeneratedCatalog\?\.preserveContext\(params\)/);assert.match(source,/WEPGeneratedCatalog.resetURL\(location.pathname\)/);
 }
});
function handoff(origin,cart=[],hash='',baseURI=origin+'/'){
 const window={},storage=new Map([['wepCart',JSON.stringify(cart)]]),location={origin,hash,pathname:'/pages/test',search:''},history={replaceState(_a,_b,url){const resolved=new URL(url,baseURI);if(resolved.origin!==origin)throw new Error('SecurityError: cross-origin history URL');this.url=resolved.href;}},document={baseURI,addEventListener(){}};
 const sandbox={window,document,location,history,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},URL,URLSearchParams,console,btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),unescape,escape,encodeURIComponent,decodeURIComponent};
 vm.runInNewContext(fs.readFileSync('universal/cart-handoff.js','utf8'),sandbox);return {api:window.WEPCartHandoff,storage,history};
}
test('cart handoff preserves exact quantities and kit pricing, excludes customer fields and removes the fragment',()=>{
 const source=handoff('https://westendpower.github.io',[{sku:'KIT',brandId:'STIHL',quantity:2,customerEmail:'PRIVATE',itemPrice:500,kitComponents:[{sku:'TOOL',quantity:2,itemTotal:600,regularUnitPrice:350,locked:true,parentSku:'KIT',customerName:'PRIVATE'}]}]);
 const target=new URL(source.api.url('https://westendpower-configurator-api.westendpower-nm.workers.dev/pages/stihl'));
 const received=handoff(target.origin,[],target.hash),cart=JSON.parse(received.storage.get('wepCart'));assert.equal(cart[0].quantity,2);assert.equal(cart[0].kitComponents[0].itemTotal,600);assert.equal(cart[0].kitComponents[0].regularUnitPrice,350);assert.equal(cart[0].kitComponents[0].locked,true);
 assert.doesNotMatch(received.storage.get('wepCart'),/PRIVATE|customer/);assert.equal(received.history.url,target.origin+'/pages/test');
 const anchored=new URL(source.api.url('https://westendpower-configurator-api.westendpower-nm.workers.dev/pages/stihl#wep-itemized-quote'));assert.equal(handoff(anchored.origin,[],anchored.hash).history.url,anchored.origin+'/pages/test#wep-itemized-quote');
 assert.equal(source.api.url('https://unrelated.example/cart.html'),'https://unrelated.example/cart.html');
 const empty=handoff('https://westendpower.github.io',[]);assert.match(empty.api.url(target.origin+'/pages/test'),/wep-cart=/);
});
test('direct builder visits preserve an existing Marketplace basket and additions apply once across repeated links',()=>{
 const market='https://westendpower.github.io',pages='https://westendpower-configurator-api.westendpower-nm.workers.dev';
 const builder=handoff(pages,[]);builder.storage.set('wepCart',JSON.stringify([{brandId:'TORO',sku:'MOWER',quantity:2,itemPrice:1000}]));builder.api.changed();
 const first=new URL(builder.api.url(market+'/westendpower-marketplace/cart.html'));
 const destination=handoff(market,[{brandId:'TORO',sku:'MOWER',quantity:8,itemPrice:1000},{sku:'OTHER',quantity:1,itemPrice:50}],first.hash);
 let cart=JSON.parse(destination.storage.get('wepCart'));assert.equal(cart.find(r=>r.sku==='MOWER').quantity,10);assert.equal(cart.find(r=>r.sku==='OTHER').quantity,1);
 // Simulate the same URL opening again with the receiver's receipt storage intact.
 const window={},history={},document={baseURI:market+'/',addEventListener(){}},storage=destination.storage;
 const sandbox={window,document,location:{origin:market,pathname:'/cart.html',search:'',hash:first.hash},history:{replaceState(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},URL,URLSearchParams,console,btoa:s=>Buffer.from(s,'binary').toString('base64'),atob:s=>Buffer.from(s,'base64').toString('binary'),unescape,escape,encodeURIComponent,decodeURIComponent};
 vm.runInNewContext(fs.readFileSync('universal/cart-handoff.js','utf8'),sandbox);cart=JSON.parse(storage.get('wepCart'));assert.equal(cart.find(r=>r.sku==='MOWER').quantity,10);
 const empty=handoff(pages,[]),noAdds=new URL(empty.api.url(market+'/westendpower-marketplace/cart.html'));const kept=handoff(market,cart,noAdds.hash);assert.equal(JSON.parse(kept.storage.get('wepCart')).length,2);
});

test('generated page cart cleanup stays on its own origin with a Marketplace base URI',()=>{
 const pages='https://westendpower-configurator-api.westendpower-nm.workers.dev',market='https://westendpower.github.io/westendpower-marketplace/';
 const source=handoff('https://westendpower.github.io',[{brandId:'STIHL',sku:'4283 011 1610 US',quantity:1}]);
 const target=new URL(source.api.url(pages+'/pages/stihl-backpack#equipment'));
 const received=handoff(pages,[],target.hash,market);
 assert.ok(received.api,'initialization reaches the cart API export');
 assert.equal(received.history.url,pages+'/pages/test#equipment');
 assert.equal(JSON.parse(received.storage.get('wepCart'))[0].sku,'4283 011 1610 US');
 const search=source.api.url(pages+'/pages/stihl-backpack');
 assert.equal(handoff(pages,[],new URL(search).hash,market).history.url,pages+'/pages/test');
});

function builderCompact(hasRefine=true){
 const {api,listeners}=compact(hasRefine),state={category:'Blowers',subcategory:'Backpack',seriesFilter:'',modelFilter:'',power:'',use:'',deck:'',specFilters:new Map(),packageComponents:new Set(),promoOnly:false},host={innerHTML:'',contains:()=>true};
 const rows=[{Category:'Blowers',SubCategory:'Backpack',Series:'BR',Model:'BR600',PowerType:'Gas',SortOrder:'5','B1-Engine':'2-MIX','P1-Kit':'T'},{Category:'Blowers',SubCategory:'Backpack',Series:'BR',Model:'BR800',PowerType:'Gas',SortOrder:'6','B1-Engine':'4-MIX'},{Category:'Blowers',SubCategory:'Backpack',Series:'AP',Model:'BGA300',PowerType:'Battery',SortOrder:'2','B1-Engine':'Electric'}];
 const matches=(r,o)=>[['category','Category','ignoreCategory'],['subcategory','SubCategory','ignoreSubcategory'],['seriesFilter','Series','ignoreSeries'],['modelFilter','Model','ignoreModel'],['power','PowerType','ignorePower'],['use','Use','ignoreUse']].every(([key,field,ignore])=>o[ignore]||!state[key]||r[field]===state[key])&&[...state.specFilters].every(([field,values])=>o.ignoreSpecifications||o.ignoreField===field||values.has(r[field]))&&(o.ignorePackage||[...state.packageComponents].every(field=>r[field]==='T'));
 const details={hidden:true},extraHost={innerHTML:'',contains:()=>true,closest:()=>details};
 const seriesHost={innerHTML:'',parentElement:{hidden:true},contains:()=>true,querySelectorAll(){
  return [...this.innerHTML.matchAll(/<input type="checkbox" name="filter-series" value="([^"]+)">/g)].map(([,value])=>({value}));
 }};
 const context={generated:true,rows,state,hosts:[host],extraHost,seriesHost,matches,specGroups:[{field:'B1-Engine',label:'Engine'}],packageGroups:[{field:'P1-Kit',label:'Kit'}],promoAvailable:true,changed(){api.render(context);}};
 api.render(context);
 const click=dataset=>listeners.click({target:{closest:s=>s==='[data-compact-group]'&&dataset.compactGroup?{dataset}:s==='[data-compact-choice]'&&dataset.compactChoice?{dataset}:s==='[data-compact-action]'&&dataset.compactAction?{dataset}:s==='[data-compact-remove]'&&dataset.compactRemove?{dataset}:null},preventDefault(){}});
 const changeSeries=(value,checked)=>listeners.change({target:{value,checked,matches:selector=>selector==='input[name="filter-series"]'}});
 return {api,state,host,context,click,extraHost,details,seriesHost,changeSeries};
}
test('builder subcategories open their power choices without a top-level Power Type button',()=>{
 const b=builderCompact();assert.match(b.host.innerHTML,/data-compact-choice="subcategory" data-value="Backpack"/);assert.doesNotMatch(b.host.innerHTML,/data-compact-group="(?:model|subcategory)"/);
 assert.doesNotMatch(b.host.innerHTML,/data-compact-group="power"/);assert.match(b.host.innerHTML,/Power Type options/);
 b.click({compactGroup:'series'});assert.match(b.host.innerHTML,/Series options/);
 const choices=[...b.host.innerHTML.matchAll(/data-compact-choice="series" data-value="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(choices,['AP','BR']);
 b.click({compactChoice:'series',value:'BR'});b.click({compactChoice:'subcategory',value:'Backpack'});assert.equal(b.state.seriesFilter,'BR');assert.match(b.host.innerHTML,/Power Type options/);assert.doesNotMatch(b.host.innerHTML,/Series options|data-value="Battery"/);
});
test('builder workbook specification and package choices remain usable and retain other selections',()=>{
 const b=builderCompact();b.state.power='Gas';b.api.render(b.context);
 b.click({compactGroup:'spec:B1-Engine'});assert.match(b.host.innerHTML,/All Engine/);assert.doesNotMatch(b.host.innerHTML,/All undefined/);
 b.click({compactChoice:'spec:B1-Engine',value:'2-MIX'});b.click({compactChoice:'spec:B1-Engine',value:'4-MIX'});assert.equal(b.state.specFilters.get('B1-Engine').size,2);
 b.click({compactGroup:'packages'});assert.doesNotMatch(b.host.innerHTML,/Engine options/);b.click({compactChoice:'packages',value:'P1-Kit'});assert.equal(b.state.packageComponents.has('P1-Kit'),true);assert.equal(b.state.power,'Gas');assert.equal(b.state.specFilters.get('B1-Engine').size,2);
 b.click({compactChoice:'packages',value:''});assert.equal(b.state.packageComponents.size,0);
 b.click({compactGroup:'spec:B1-Engine'});b.click({compactChoice:'spec:B1-Engine',value:''});assert.equal(b.state.specFilters.size,0);
});
test('builder controls retain incompatible selected values for clearing, without clearing other filters',()=>{
 const b=builderCompact();b.state.power='Gas';b.state.modelFilter='BGA300';b.api.render(b.context);
 b.click({compactChoice:'subcategory',value:'Backpack'});assert.match(b.host.innerHTML,/data-value="Gas"/);assert.match(b.host.innerHTML,/data-value="Battery"/);
 b.click({compactChoice:'power',value:''});assert.equal(b.state.power,'');assert.equal(b.state.modelFilter,'BGA300');
 assert.match(b.host.innerHTML,/<a [^>]*href="promotions\.html">Promotions<\/a>/);
 assert.equal(b.state.promoOnly,false);assert.equal(b.state.modelFilter,'BGA300');
 b.state.promoOnly=true;
 b.click({compactAction:'models'});assert.equal(b.state.modelFilter,'');assert.equal(b.state.promoOnly,true);
});


test('category pages show available workbook spec buttons before and after selecting a subcategory',()=>{
 const b=builderCompact();b.context.categoryLayout=true;b.context.componentControls='<button data-shop-mode="batteries">Batteries</button><button data-shop-mode="chargers">Chargers</button>';b.state.subcategory='';
 b.context.rows.push({Category:'Blowers',SubCategory:'Handheld',Series:'AK',Model:'BGA60',PowerType:'Battery',SortOrder:'1','B11-Speed':'160 mph'},{Category:'Blowers',SubCategory:'Walk-Behind',Series:'Force',Model:'F602X',PowerType:'Gas',SortOrder:'8'},{Category:'Trimmers',SubCategory:'Other type',Series:'FS',Model:'FS1',PowerType:'Gas'});
 b.context.specGroups[0]={field:'B11-Engine',label:'Engine'};
 for(const row of b.context.rows.filter(row=>row['B1-Engine']))row['B11-Engine']=row['B1-Engine'];
 b.context.rows.find(row=>row.SubCategory==='Walk-Behind')['B2-Drive']='Self-propelled';
 b.context.specGroups.push({field:'B11-Speed',label:'Speed'},{field:'B2-Drive',label:'Drive'});
 const match=b.context.matches;b.context.matches=(r,o)=>r.Category==='Blowers'&&match(r,o);
 b.api.render(b.context);const generated=b.host.innerHTML;
 assert.match(generated,/data-compact-choice="subcategory" data-value="Handheld"/);
 assert.match(generated,/data-value="Backpack"/);
 assert.match(generated,/data-value="Walk-Behind"/);
 assert.match(generated,/aria-label="Specifications".*spec:B11-Engine.*spec:B11-Speed/);
 assert.doesNotMatch(generated,/Other type|spec:B2-Drive|data-compact-group="(?:subcategory|model|power)"/);
 b.context.generated=false;b.api.render(b.context);assert.equal(b.host.innerHTML,generated);
 b.click({compactGroup:'spec:B11-Speed'});
 assert.match(b.host.innerHTML,/data-compact-choice="spec:B11-Speed" data-value="160 mph"/);

 b.click({compactChoice:'subcategory',value:'Backpack'});
 assert.match(b.host.innerHTML,/aria-label="Specifications".*data-compact-group="spec:B11-Engine"/);
 assert.doesNotMatch(b.host.innerHTML,/data-compact-group="spec:B11-Speed"/);
 b.click({compactGroup:'spec:B11-Engine'});
 b.click({compactChoice:'spec:B11-Engine',value:'2-MIX'});
 assert.deepEqual([...b.state.specFilters.get('B11-Engine')],['2-MIX']);
 assert.match(b.host.innerHTML,/data-value="Backpack" aria-pressed="true"/);
 b.click({compactChoice:'subcategory',value:'Backpack'});
 assert.equal(b.state.subcategory,'');
 assert.match(b.host.innerHTML,/data-value="Backpack" aria-pressed="false"/);
 assert.doesNotMatch(b.host.innerHTML,/data-value="Handheld"|data-compact-group="spec:B11-Speed"/);
 assert.deepEqual([...b.state.specFilters.get('B11-Engine')],['2-MIX']);
 b.click({compactGroup:'spec:B11-Engine'});
 b.click({compactChoice:'spec:B11-Engine',value:''});
 assert.match(b.host.innerHTML,/data-value="Handheld".*data-compact-group="spec:B11-Speed"/);

 b.click({compactChoice:'subcategory',value:'Handheld'});
 assert.equal(b.state.subcategory,'Handheld');
 assert.equal(b.state.specFilters.size,0);
 assert.doesNotMatch(b.host.innerHTML,/data-compact-group="spec:B11-Engine"|Engine options/);
 b.click({compactGroup:'spec:B11-Speed'});
 assert.match(b.host.innerHTML,/data-compact-choice="spec:B11-Speed" data-value="160 mph"/);

 b.click({compactChoice:'subcategory',value:'Walk-Behind'});
 assert.doesNotMatch(b.host.innerHTML,/aria-label="Specifications"|spec:B2-Drive/);
 b.click({compactChoice:'subcategory',value:'Handheld'});
 assert.doesNotMatch(b.host.innerHTML,/data-compact-group="series"|data-shop-mode|Series options/);
 assert.match(b.seriesHost.innerHTML,/type="checkbox" name="filter-series" value="AK"/);
 b.state.seriesFilter='AK';b.state.shopMode='equipment';b.api.render(b.context);
 const selectionHost={innerHTML:'',contains:()=>true};b.context.selectionHost=selectionHost;
 b.api.renderSelectedOptions(selectionHost,b.state);
 assert.match(selectionHost.innerHTML,/Remove Series: AK/);
 b.click({compactRemove:'seriesFilter',value:'AK'});assert.equal(b.state.seriesFilter,'');
 b.click({compactAction:'clear'});
 assert.equal(b.state.subcategory,'');assert.equal(b.state.seriesFilter,'');
 assert.match(b.host.innerHTML,/aria-label="Specifications".*spec:B11-Engine.*spec:B11-Speed/);
});

test('mower filters hide incompatible subcategories, factory options, specifications and power types',()=>{
 const b=builderCompact(false);b.context.categoryLayout=true;b.context.generated=false;b.state.category='Mowers';b.state.subcategory='';
 b.context.promotionControl='<label><input type="checkbox"> Promotions</label>';
 b.context.rows=b.api.applyWorkbookSpecButtons([
  {Category:'Mowers',SubCategory:'Zero-Turns',Series:'TimeCutter',Use:'Residential',PowerType:'Gas',CuttingWidth:'42',P1:'Armrests'},
  {Category:'Mowers',SubCategory:'Stand-Ons',Use:'Commercial',PowerType:'Battery',P1:'Lights'},
  {Category:'Mowers',SubCategory:'MULTI-FORCE',Use:'Commercial',PowerType:'Diesel',P1:'EFI',B1:'Transmission',SpecLabel1:'Transmission',SpecValue1:'Hydro'},
  {Category:'Mowers',SubCategory:'Walk-Behind',Series:'TurfMaster',Use:'Commercial',PowerType:'Gas',CuttingWidth:'30'}
 ]);
 b.context.specGroups=[{field:'B11-Transmission',label:'Transmission'}];
 b.api.render(b.context);
 for(const label of ['Clear','Zero-Turns','Walk-Behind','Stand-Ons','MULTI-FORCE','Lights','EFI','Transmission'])assert.ok(b.host.innerHTML.includes(label),label);
 assert.doesNotMatch(b.host.innerHTML,/Promotions/);
 assert.doesNotMatch(b.extraHost.innerHTML,/Promotions/);
 assert.doesNotMatch(b.host.innerHTML,/data-compact-group="series"|Batteries &amp; Chargers/);
 assert.match(b.host.innerHTML,/aria-label="Power Type".*data-value="Gas"/);
 assert.match(b.host.innerHTML,/wep-category-primary.*data-compact-choice="use".*aria-label="Power Type"/);
 assert.doesNotMatch(b.host.innerHTML,/data-compact-group="(?:deck|power|use)"/);
 assert.match(b.seriesHost.innerHTML,/<label><input type="checkbox" name="filter-series" value="TurfMaster"> <span>TurfMaster<\/span><\/label>/);
 assert.equal(b.seriesHost.parentElement.hidden,false);
 assert.equal(b.details.hidden,true);
 b.click({compactChoice:'use',value:'Residential'});
 assert.match(b.host.innerHTML,/Zero-Turns.*Armrests.*data-value="Gas"/);
 assert.doesNotMatch(b.host.innerHTML,/Stand-Ons|MULTI-FORCE|Walk-Behind|Lights|EFI|Transmission|data-value="(?:Battery|Diesel)"/);
 b.click({compactChoice:'subcategory',value:'Zero-Turns'});
 assert.equal(b.state.use,'Residential');
 assert.match(b.host.innerHTML,/data-value="Zero-Turns" aria-pressed="true"/);
 b.click({compactChoice:'subcategory',value:'Zero-Turns'});
 assert.doesNotMatch(b.host.innerHTML,/data-value="Stand-Ons"/);
 b.click({compactChoice:'use',value:'Residential'});
 assert.match(b.host.innerHTML,/data-value="Stand-Ons"/);
 b.click({compactChoice:'subcategory',value:'Walk-Behind'});
 assert.equal(b.state.use,'');
 assert.match(b.seriesHost.innerHTML,/value="TurfMaster"/);
 assert.doesNotMatch(b.seriesHost.innerHTML,/value="TimeCutter"|<button|All Series/);
 b.changeSeries('TurfMaster',true);
 assert.equal(b.state.seriesFilter,'TurfMaster');
 b.changeSeries('TurfMaster',false);
 assert.equal(b.state.seriesFilter,'');

 b.context.generated=true;b.api.render(b.context);
 assert.equal(b.seriesHost.parentElement.hidden,true);
 assert.match(b.extraHost.innerHTML,/data-compact-group="deck"/);
 assert.doesNotMatch(b.extraHost.innerHTML,/data-compact-group="series"/);
});

test('battery systems have a Battery Series heading while equipment series keep Series',()=>{
 const b=builderCompact();b.context.rows=[{Category:'Blowers',SubCategory:'Backpack',PowerType:'Battery',Series:'AP',System:'AP'},{Category:'Blowers',SubCategory:'Backpack',PowerType:'Battery',Series:'AK',System:'AK'}];b.api.render(b.context);
 assert.match(b.host.innerHTML,/>Battery Series<\/button>/);b.click({compactGroup:'series'});assert.match(b.host.innerHTML,/Battery Series options/);assert.match(b.host.innerHTML,/All Battery Series/);
 b.context.rows=[{Category:'Blowers',SubCategory:'Backpack',PowerType:'Battery',Series:'Optimus Z',System:'82V'}];b.api.render(b.context);assert.doesNotMatch(b.host.innerHTML,/Battery Series/);assert.match(b.host.innerHTML,/>Series<\/button>/);
 b.state.power='Battery';b.click({compactAction:'models'});assert.equal(b.state.power,'');assert.equal(b.state.subcategory,'');assert.match(b.host.innerHTML,/Power Type options/);
});

test('Dealer Specials use the normal equipment price boxes and open the exact offer at MSRP',()=>{
 const window={crypto:require('node:crypto').webcrypto};
 const document={addEventListener(){},querySelector:()=>true};
 for(const file of ['package-components','package-pricing','equipment-package-pricing','marketplace-card']){
  vm.runInNewContext(fs.readFileSync('universal/'+file+'.js','utf8'),{window,document,URL,URLSearchParams});
 }
 const variant={sku:'4238 011 2823 US',model:'TS410',description:'STIHL TS410',msrp:1449.99,price:1200,sale:1200,
  marketplaceRow:{SKU:'4238 011 2823 US',MSRP:'1449.99',SalePrice:'1200',Active:'T'}};
 const family={key:'STIHL|TS410',model:'TS410',brand:'STIHL',power:'Gas',category:'Concrete Saws',variants:[variant]};
 const builder='https://dealer.test/product-options.html?brand=STIHL&sku=4238+011+2823+US';
 const context={state:{compare:new Set()},DATA:{},money:v=>'$'+Number(v).toFixed(2),selectedPriceVariant:()=>variant,
  selectedStock:()=>null,priceChoices:()=>[],paymentSelectionUrl:()=>builder,sawHeaderBars:()=>'',
  stockHeaderMarkup:(_family,_variant,dealer)=>dealer?.unit?'Stocked':'Check Availability',
  promoInfo:v=>({type:'sale',savings:249.99,price:1200,regular:v.msrp}),
  cardFinanceMarkup:(_family,_url,msrpOnly)=>msrpOnly?'Out-the-Door Price':'$100.00 per Month',
  selectPackageVariant(){},refreshSelectedCard(){}};
 const render=window.WestEndMarketplaceCard.render;
 const normal=render(family,context);
 assert.match(normal,/\$1200\.00/);
 assert.match(normal,/data-pp-add/);
 for(const unit of [null,{unitRef:'exact-unit',store:'Danbury'}]){
  const url=new URL(builder);
  url.searchParams.set(unit?'unit':'stockChoice',unit?'exact-unit':'orderable');
  const offer={key:unit?.unitRef||'orderable',variant,unit,url:url.href};
  const dealer=render(family,{...context,dealerOffer:offer,dealerOffers:[offer]});
  for(const marker of ['pp-equipment-base','pp-equipment-package','STIHL Base Price','Package MSRP','Attach:','Access:','pp-add-cart','Out-the-Door Price']){
   assert.ok(dealer.includes(marker),marker);
   assert.ok(normal.includes(marker)||['Out-the-Door Price','Package MSRP'].includes(marker),marker);
  }
  assert.match(dealer,/\$1449\.99/);
  assert.doesNotMatch(dealer,/\$1200\.00|\$100\.00 per Month|market-savings-banner/);
  const links=[...dealer.matchAll(/href="([^"]+)"/g)].map(([,href])=>new URL(href.replaceAll('&amp;','&'),builder));
  const tag=links.find(link=>link.pathname.endsWith('/price-tag.html'));
  const buy=links.find(link=>link.pathname.endsWith('/product-options.html'));
  assert.equal(tag.searchParams.get('dealerSpecial'),'1');
  assert.equal(tag.searchParams.get('selected'),variant.sku);
  for(const link of [tag,buy])assert.equal(link.searchParams.get(unit?'unit':'stockChoice'),unit?'exact-unit':'orderable');
 }
});

test('workbook B slots create spec buttons and filter products by the paired values',()=>{
 const {api,listeners}=compact();
 const source=[
  {SKU:'76411',Category:'Mowers',B1:'Engine',B2:'Transmission',SpecLabel1:'Engine',SpecValue1:'Kawasaki',SpecLabel3:'Transmission',SpecValue3:'HG-ZT2800'},
  {SKU:'OTHER',Category:'Mowers',B10:' engine ',SpecLabel5:'ENGINE',SpecValue5:'Kohler'},
  {SKU:'UNCONFIGURED',Category:'Mowers',B1:'No Such Spec',SpecLabel1:'Engine',SpecValue1:'Kawasaki'},
  {SKU:'TRACKED',Category:'Snow Blowers','B2-Engine':'Honda'},
  {SKU:'WHEELED',Category:'Snow Blowers',B1:'Engine',SpecLabel2:'Engine',SpecValue2:'Honda'}
 ];
 const rows=api.applyWorkbookSpecButtons(source);
 assert.equal(rows[0]['B11-Engine'],'Kawasaki');
 assert.equal(rows[1]['B11-Engine'],'Kohler');
 assert.equal(rows[0]['B11-Transmission'],'HG-ZT2800');
 assert.equal(rows[2],source[2]);
 assert.equal(rows[3],source[3]);
 assert.equal(rows[4]['B11-Engine'],'Honda');
 assert.equal(rows[4]['B2-Engine'],undefined);
 assert.equal(source[0]['B11-Engine'],undefined);

 const state={category:'Mowers',specFilters:new Map(),packageComponents:new Set()};
 const host={innerHTML:'',contains:()=>true};
 const matches=(row,options={})=>row.Category===state.category&&
  (options.ignoreSpecifications||[...state.specFilters].every(([field,values])=>field===options.ignoreField||values.has(row[field])));
 const context={rows,state,categoryLayout:true,hosts:[host],matches,changed:()=>api.render(context),
  specGroups:[{field:'B11-Engine',label:'Engine'},{field:'B11-Transmission',label:'Transmission'}]};
 const click=dataset=>listeners.click({target:{closest:selector=>{
  if(selector==='[data-compact-group]'&&dataset.compactGroup)return {dataset};
  if(selector==='[data-compact-choice]'&&dataset.compactChoice)return {dataset};
  return null;
 }},preventDefault(){}});
 api.render(context);
 assert.match(host.innerHTML,/>Engine<\/button>/);
 assert.match(host.innerHTML,/>Transmission<\/button>/);
 click({compactGroup:'spec:B11-Engine'});
 assert.match(host.innerHTML,/>Kawasaki<\/button>/);
 assert.match(host.innerHTML,/>Kohler<\/button>/);
 click({compactChoice:'spec:B11-Engine',value:'Kawasaki'});
 assert.deepEqual(Array.from(rows.filter(row=>matches(row)),row=>row.SKU),['76411']);
 click({compactChoice:'spec:B11-Engine',value:''});
 assert.equal(state.specFilters.size,0);
});

test('P slots create direct feature filters for the selected subcategory and brand',()=>{
 const b=builderCompact();
 b.context.categoryLayout=true;
 b.context.specGroups=[];
 b.context.packageGroups=[{field:'P1-Loader',label:'Loader'}];
 b.state.category='Snow Blowers';
 b.state.subcategory='Two Stage';
 b.state.brand='TORO';
 b.context.rows=b.api.applyWorkbookSpecButtons([
  {SKU:'A',BrandID:'TORO',Category:'Snow Blowers',SubCategory:'Two Stage',P1:'Lights',P2:'Hand Warmers','P1-Loader':'T'},
  {SKU:'B',BrandID:'TORO',Category:'Snow Blowers',SubCategory:'Two Stage',P3:' lights '},
  {SKU:'C',BrandID:'TORO',Category:'Snow Blowers',SubCategory:'Single Stage',P1:'F',P2:'0'},
  {SKU:'D',BrandID:'HONDA',Category:'Snow Blowers',SubCategory:'Two Stage',P2:'Light Bar'},
  {SKU:'E',BrandID:'TORO',Category:'Mowers',SubCategory:'Two Stage',P1:'Cab'}
 ]);
 const match=b.context.matches;
 b.context.matches=(row,options)=>row.BrandID===b.state.brand&&row.Category===b.state.category&&
  match(row,options)&&(options.ignorePackage||[...b.state.packageComponents].every(field=>row[field]==='T'));
 b.api.render(b.context);
 assert.match(b.host.innerHTML,/aria-label="Factory Installed"/);
 assert.equal((b.host.innerHTML.match(/>Lights<\/button>/g)||[]).length,1);
 assert.match(b.host.innerHTML,/>Hand Warmers<\/button>/);
 assert.doesNotMatch(b.host.innerHTML,/>Light Bar<\/button>|>Cab<\/button>/);
 assert.match(b.host.innerHTML,/>Loader<\/button>/);
 assert.equal(b.context.rows[0]['P1-Loader'],'T');

 b.click({compactChoice:'feature',value:'P0-Lights'});
 assert.match(b.host.innerHTML,/data-value="P0-Lights" aria-pressed="true"/);
 assert.deepEqual(Array.from(b.context.rows.filter(row=>b.context.matches(row,{})),row=>row.SKU),['A','B']);
 b.click({compactChoice:'feature',value:'P0-Hand Warmers'});
 assert.deepEqual(Array.from(b.context.rows.filter(row=>b.context.matches(row,{})),row=>row.SKU),['A']);
 b.click({compactChoice:'feature',value:'P0-Loader'});
 assert.equal(b.state.packageComponents.size,3);
 b.click({compactChoice:'feature',value:'P0-Loader'});
 assert.deepEqual([...b.state.packageComponents],['P0-Lights','P0-Hand Warmers']);

 b.click({compactChoice:'feature',value:'P0-Lights'});
 assert.equal(b.state.packageComponents.has('P0-Lights'),false);
 assert.doesNotMatch(b.host.innerHTML,/data-value="Single Stage"/);
 b.click({compactChoice:'feature',value:'P0-Hand Warmers'});
 assert.match(b.host.innerHTML,/data-value="Single Stage"/);
 b.click({compactChoice:'subcategory',value:'Single Stage'});
 assert.equal(b.state.packageComponents.size,0);
 assert.doesNotMatch(b.host.innerHTML,/aria-label="Specifications"|data-compact-choice="feature"/);
});

test('category power buttons use the current brand and subcategory and keep the selected type clearable',()=>{
 const b=builderCompact();
 b.context.categoryLayout=true;
 b.state.subcategory='';
 b.state.brand='';
 b.context.rows=[
  {Category:'Blowers',SubCategory:'Handheld',BrandID:'TORO',PowerType:'Electric'},
  {Category:'Blowers',SubCategory:'Handheld',BrandID:'TORO',PowerType:'Battery',Series:'Flex-Force'},
  {Category:'Blowers',SubCategory:'Backpack',BrandID:'STIHL',PowerType:'Gas'},
  {Category:'Blowers',SubCategory:'Walk-Behind',BrandID:'OTHER',PowerType:'Propane'}
 ];
 const match=b.context.matches;
 b.context.matches=(row,opts)=>(!b.state.brand||row.BrandID===b.state.brand)&&match(row,opts);
 b.api.render(b.context);
 assert.match(b.host.innerHTML,/wep-category-subcategories.*Handheld.*wep-category-power.*Electric.*Battery.*Gas.*Propane/);
 b.click({compactChoice:'subcategory',value:'Handheld'});
 assert.match(b.host.innerHTML,/data-compact-choice="power" data-value="Electric"/);
 assert.doesNotMatch(b.host.innerHTML,/data-compact-choice="power" data-value="(?:Gas|Propane)"/);
 b.click({compactChoice:'power',value:'Battery'});
 assert.equal(b.state.power,'Battery');
 assert.match(b.host.innerHTML,/data-value="Battery" aria-pressed="true"/);
 b.click({compactGroup:'series'});
 b.click({compactChoice:'series',value:'Flex-Force'});
 b.click({compactChoice:'power',value:'Electric'});
 assert.equal(b.state.seriesFilter,'');
 assert.equal(b.state.power,'Electric');
 b.click({compactChoice:'power',value:'Electric'});
 assert.equal(b.state.power,'');
 b.click({compactChoice:'subcategory',value:'Backpack'});
 assert.match(b.host.innerHTML,/data-compact-choice="power" data-value="Gas"/);
 b.state.brand='TORO';b.api.render(b.context);
 assert.doesNotMatch(b.host.innerHTML,/aria-label="Power Type"/);
});

test('category filters place factory options, specs, and spec choices in order and clear the current selections',()=>{
 const b=builderCompact();
 b.context.generated=false;
 b.context.categoryLayout=true;
 b.context.keepBrand=true;
 b.context.selectionHost={innerHTML:'',contains:()=>true};
 Object.assign(b.state,{shopMode:'equipment',brand:new Set(['TORO']),availability:new Set(['Stocked']),buyOnline:true,promoOnly:true});
 b.context.rows=b.api.applyWorkbookSpecButtons([{
  Category:'Blowers',SubCategory:'Backpack',PowerType:'Gas',B1:'Clearing Width',
  SpecLabel1:'Clearing Width',SpecValue1:'26"',P1:'Hand Warmers'
 }]);
 b.context.specGroups=[{field:'B11-Clearing Width',label:'Clearing Width'}];
 b.context.changed=()=>{b.api.render(b.context);b.api.renderSelectedOptions(b.context.selectionHost,b.state);};
 b.context.changed();
 const layout=b.host.innerHTML;
 assert.match(layout,/data-compact-action="clear".*aria-label="Factory Installed".*aria-label="Specifications".*aria-label="Power Type"/);
 assert.doesNotMatch(layout,/Clearing Width options|All Models/);
 assert.equal(b.context.selectionHost.hidden,true);
 b.click({compactChoice:'power',value:'Gas'});
 b.click({compactGroup:'spec:B11-Clearing Width'});
 assert.match(b.host.innerHTML,/aria-label="Power Type".*aria-label="Clearing Width options"/);
 b.click({compactChoice:'spec:B11-Clearing Width',value:'26"'});
 b.click({compactChoice:'feature',value:'P0-Hand Warmers'});
 assert.match(b.context.selectionHost.innerHTML,/Selected Options.*>Gas .*26&quot; .*Hand Warmers /);
 assert.doesNotMatch(b.context.selectionHost.innerHTML,/Backpack|Blowers|product families/);

 b.click({compactRemove:'B11-Clearing Width',value:'26"'});
 assert.equal(b.state.specFilters.size,0);
 assert.doesNotMatch(b.context.selectionHost.innerHTML,/26&quot;/);
 b.click({compactAction:'clear'});
 assert.equal(b.state.category,'Blowers');
 assert.deepEqual([...b.state.brand],['TORO']);
 assert.equal(b.state.power,'');
 assert.equal(b.state.subcategory,'');
 assert.equal(b.state.packageComponents.size,0);
 assert.equal(b.state.availability.size,0);
 assert.equal(b.state.buyOnline,false);
 assert.equal(b.state.promoOnly,false);
 assert.equal(b.context.selectionHost.hidden,true);
 assert.doesNotMatch(b.host.innerHTML,/Clearing Width options/);
});

test('category toolbar uses the dedicated Use column across brands',()=>{
 const b=builderCompact();
 b.context.categoryLayout=true;
 b.state.shopMode='equipment';
 b.context.selectionHost={innerHTML:'',contains:()=>true};
 b.context.rows[0].Use='Residential';
 b.context.rows[0].BrandID='TORO';
 Object.assign(b.context.rows[1],{Use:'Commercial',BrandID:'YANMAR','B11-Use':'Commercial'});
 b.context.rows[2].Use='Municipal';
 b.context.specGroups.push({field:'B11-Use',label:'Use'});
 const matches=b.context.matches;
 b.context.matches=(row,options)=>(!b.state.brand||row.BrandID===b.state.brand)&&matches(row,options);
 b.context.changed=()=>{b.api.render(b.context);b.api.renderSelectedOptions(b.context.selectionHost,b.state);};
 for(const generated of [false,true]){
  b.context.generated=generated;
  b.context.changed();
  assert.match(b.host.innerHTML,/aria-label="Use".*data-value="Commercial".*data-value="Municipal".*data-value="Residential".*aria-label="Power Type"/);
  assert.doesNotMatch(b.host.innerHTML,/data-compact-group="use"/);
  assert.doesNotMatch(b.host.innerHTML,/spec:B11-Use/);
  assert.doesNotMatch(b.extraHost.innerHTML,/data-compact-group="use"/);
 }
 assert.match(b.host.innerHTML,/data-compact-choice="use" data-value="Commercial"/);
 assert.match(b.host.innerHTML,/data-compact-choice="use" data-value="Residential"/);
 b.click({compactChoice:'use',value:'Commercial'});
 assert.equal(b.state.use,'Commercial');
 assert.match(b.context.selectionHost.innerHTML,/Remove Use: Commercial/);
 b.click({compactRemove:'use',value:'Commercial'});
 assert.equal(b.state.use,'');
 b.state.brand='TORO';
 b.context.changed();
 assert.doesNotMatch(b.host.innerHTML,/data-compact-choice="use" data-value="Commercial"/);
 delete b.context.rows[0].Use;
 b.context.changed();
 assert.doesNotMatch(b.host.innerHTML,/aria-label="Use"|data-compact-choice="use"/);
});

test('Toro category tiles resolve brand-folder photos and keep shared paths as fallbacks',()=>{
 const listeners={},window={addEventListener:(name,listener)=>listeners[name]=listener};
 vm.runInNewContext(fs.readFileSync('universal/marketplace-card.js','utf8'),{window});
 const render=window.WestEndMarketplaceCard.categoryPhotoMarkup;
 assert.match(render([{BrandID:'TORO',ImageURL:'images/products/38361.JPG'}]),
  /src="brands\/toro\/images\/products\/38361\.JPG".*data-wep-photo-retries="images\/products\/38361\.JPG"/);
 assert.match(render([{BrandID:'TORO',ImageURL:'brands/toro/images/products/38361.JPG'}]),
  /src="brands\/toro\/images\/products\/38361\.JPG"/);
 assert.match(render([{BrandID:'YANMAR',ImageURL:'images/Products/SA223.jpg'}]),/src="images\/Products\/SA223\.jpg"/);
 assert.equal(render([{BrandID:'TORO',ImageURL:'SKU'}]),'<span>View equipment</span>');

 const label={hidden:true};
 let removed=false;
 const target={tagName:'IMG',dataset:{wepPhotoRetries:'images/products/38361.JPG'},
  hasAttribute:name=>name==='data-wep-tile-photo',parentElement:{querySelector:()=>label},remove(){removed=true;}};
 listeners.error({target});
 assert.equal(target.src,'images/products/38361.JPG');
 assert.equal(label.hidden,true);
 listeners.error({target});
 assert.equal(label.hidden,false);
 assert.equal(removed,true);
});
