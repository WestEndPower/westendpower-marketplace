'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const p=require('../universal/promotions.js'),{parse,isPrivate}=require('../scripts/marketplace-sync.cjs');
const base={SKU:'72530',Active:'T',BrandID:'TORO',MSRP:'18000',SalePrice:'16999',FinancingEligible:'T',FleetEligible:'T'};
const program={Active:'T',Public:'T',Display:'T',BrandID:'TORO',APR:'0',TermMonths:'60',StartDate:'2026-11-01',EndDate:'2027-01-31',Group_ALL_TORO:'T'};
test('promotion types switch in place within the standard shopping filters on all routes',async()=>{
 const vm=require('node:vm');
 for(const file of ['universal/marketplace.js','shop-by-product.html','shop-by-brand.html']){
  const source=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
  const start=source.indexOf('  function groupPromotionControl(){'),end=source.indexOf('  function marketplaceRowMatches(',start);
  const state={promoOnly:false,promoView:'group',category:'Mowers',subcategory:'Zero-Turns',brand:new Set(['TORO']),deck:'52'};
  const host={append(){}},refreshes=[];
  let options,change,loaded=0;
  const api=vm.runInNewContext(source.slice(start,end)+';({applyShoppingPromotion,renderPromotionControls,groupPromotionControl});',{
   state,DATA:{inventoryByBrand:new Map()},$:()=>host,
   window:{WestEndPromotions:{renderControls:(_host,_view,callback,settings)=>{change=callback;options=settings;}}},
   syncMarketplaceUrl:push=>refreshes.push(push),renderTopFilters(){},renderSidebar(){},filterFamilies(){},track(){},
   ensurePromotionPrograms:async()=>{loaded++;}
  });
  api.renderPromotionControls();assert.equal(host.hidden,true,file);
  await api.applyShoppingPromotion('group');api.renderPromotionControls();
  assert.equal(host.hidden,false,file);assert.equal(options.groupOption,true,file);
  await change('dealer');assert.equal(state.promoView,'dealer',file);
  assert.match(api.groupPromotionControl(),/aria-pressed="true"/);
  assert.deepEqual([state.category,state.subcategory,[...state.brand],state.deck],['Mowers','Zero-Turns',['TORO'],'52'],file);
  await change('zero');assert.equal(loaded,2,file);
  await api.applyShoppingPromotion('');api.renderPromotionControls();
  assert.equal(host.hidden,true,file);assert.equal(state.promoOnly,false,file);
  assert.deepEqual(refreshes,[true,true,true,true],file);
  const top=source.slice(source.indexOf('  function renderTopFilters(){'));
  assert.doesNotMatch(top.slice(0,top.indexOf('    const compactFilters=')),/if\(promotionResults\(\)\)/,file);
 }
});
test('the shopping promotion row adds All Promotions without changing the landing page buttons',async()=>{
 const vm=require('node:vm');
 const element=()=>({dataset:{},children:[],append(child){this.children.push(child);},replaceChildren(){this.children=[];},setAttribute(){}});
 const window={},document={createElement:element};
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../universal/promotions.js'),'utf8'),{window,document,URLSearchParams});
 const host=element();let selected;
 window.WestEndPromotions.renderControls(host,'dealer',value=>{selected=value;},{dealerAvailable:true,groupOption:true});
 const pills=host.children[0].children;
 assert.deepEqual(pills.map(child=>child.textContent),['All Promotions','Sale / Discount','0% Financing','Coming Soon','Dealer Specials']);
 await pills[0].onclick();assert.equal(selected,'group');
 window.WestEndPromotions.renderControls(host,'',()=>{},{dealerAvailable:true});
 assert.equal(host.children[0].children.length,4);
 assert.equal(p.matches({...base,PromotionZeroFinance:'T'},'group'),true);
 assert.equal(p.matches({...base,RebateToCustomer:'100'},'group'),true);
 assert.equal(p.matches({...base,SalePrice:'0',PromotionZeroFinance:'F'},'group'),false);
});
test('rebates roll from coming to current at Eastern midnight and expire after their inclusive end date',()=>{
 const row={...base,SalePrice:'0',RebateToCustomer:'1000',RebateStartDate:'2026-11-01',RebateEndDate:'2027-01-31'};
 assert.equal(p.matches(row,'coming',[],'2026-10-31'),true);assert.equal(p.matches(row,'current',[],'2026-10-31'),false);
 assert.equal(p.matches(row,'current',[],'2026-11-01'),true);assert.equal(p.matches(row,'coming',[],'2026-11-01'),false);
 assert.equal(p.matches(row,'current',[],'2027-01-31'),true);assert.equal(p.matches(row,'current',[],'2027-02-01'),false);
 assert.equal(p.today(new Date('2026-11-01T03:59:59Z')),'2026-10-31');assert.equal(p.today(new Date('2026-11-01T04:00:00Z')),'2026-11-01');
});
test('expiring soon includes only active offers ending in the current calendar month',()=>{
 const row={...base,RebateToCustomer:'100',RebateStartDate:'2026-10-01',RebateEndDate:'2026-10-31'};
 assert.equal(p.matches(row,'expiring',[],'2026-10-01'),true);assert.equal(p.matches(row,'expiring',[],'2026-10-31'),true);assert.equal(p.matches(row,'expiring',[],'2026-11-01'),false);
 assert.equal(p.matches({...row,RebateStartDate:'2026-10-29'},'expiring',[],'2026-10-28'),false);
 assert.equal(p.matches({...row,RebateEndDate:'2026-11-02'},'expiring',[],'2026-10-31'),false);
});
test('MAP fallback, dealer-only rebates, zero and invalid dates never invent promotions',()=>{
 assert.equal(p.matches({...base,SalePrice:base.MSRP},'current',[],'2026-10-31'),false);
 for(const RebateToCustomer of ['', '0', '#VALUE!'])assert.equal(p.matches({...base,SalePrice:'0',RebateToCustomer,RebateToDealer:'100'},'current',[],'2026-10-31'),false);
 for(const date of ['#VALUE!','00-Jan-00','2026-02-30'])assert.equal(p.matches({...base,SalePrice:'0',RebateToCustomer:'100',RebateStartDate:date},'current',[],'2026-10-31'),false);
 assert.equal(p.matches({...base,SaleStartDate:'2026-11-01',SaleEndDate:'2026-10-31'},'current',[],'2026-10-31'),false);
 assert.equal(p.matches({...base,SaleStartDate:'2026-10-01',SaleEndDate:'2026-10-31'},'current',[],'2026-10-31'),true);
});
test('0% finance requires public active matching programs; SKU exclusion wins and nonzero or missing APR is excluded',()=>{
 assert.equal(p.financeMatches(base,program),true);
 for(const changes of [{APR:'0.0599'},{APR:''},{Active:'F'},{Public:'F'},{Display:'F'},{BrandID:'STIHL'},{72530:'F'}])assert.equal(p.financeMatches(base,{...program,...changes}),false);
 assert.equal(p.financeMatches({...base,FinancingEligible:'F'},program),false);
 assert.equal(p.financeMatches(base,{...program,Group_ALL_TORO:'F',72530:'T'}),true);
});
test('financing alone cannot qualify categories or SKUs for any dated promotion view',()=>{
 for(const [view,day] of [['coming','2026-10-31'],['current','2026-11-01'],['expiring','2027-01-01']])assert.equal(p.matches({...base,SalePrice:'0'},view,[program],day),false);
 const row={...base,SalePrice:'0',RebateToCustomer:'1000',RebateStartDate:'2026-10-01',RebateEndDate:'2026-10-31'};
 assert.equal(p.matches(row,'current',[program],'2026-10-31'),true);
 assert.equal(p.matches(row,'expiring',[program],'2026-10-31'),true);
 assert.equal(p.matches(row,'coming',[program],'2026-10-31'),false);
 assert.equal(p.matches(row,'current',[program],'2026-11-01'),false);
 assert.ok(p.offers(base,[program],'2026-11-01').some(o=>o.type==='finance'),'financing data remains available independently');
 const future={...base,SaleStartDate:'2026-11-01',SaleEndDate:'2026-11-30'};
 assert.equal(p.matches(future,'coming',[program],'2026-10-31'),true);
 assert.ok(p.offerLabels(future,'coming',[program],'2026-10-31').every(label=>!label.includes('financing')));
});
test('0.00% Offers requires protected SKU eligibility rather than public group flags',()=>{
 assert.equal(p.matches(base,'zero',[program],'2026-11-01'),false);
 assert.equal(p.matches({...base,PromotionZeroFinance:'F'},'zero',[program],'2026-11-01'),false);
 assert.equal(p.matches({...base,PromotionZeroFinance:'T'},'zero',[],'2026-11-01'),true);
 assert.equal(p.matches({...base,PromotionZeroFinance:'T',FinancingEligible:'F'},'zero',[program],'2026-11-01'),false);
 assert.equal(p.matches({...base,PromotionZeroFinance:'T',Active:'F'},'zero',[program],'2026-11-01'),false);
 assert.deepEqual(Object.values(p.views),['Sale / Discount','0% Financing','Coming Soon','Dealer Specials']);
});
test('finance projection is applied by brand and SKU and rejects legacy unverified responses',async()=>{
 const saved=global.fetch,rows=[{...base},{...base,BrandID:'STIHL',SKU:'4313 011 2121 US'}];
 try{
  global.fetch=async(_url,options)=>{const {brandId,finance}=JSON.parse(options.body);assert.equal(finance,true);return {ok:true,json:async()=>({ok:true,brandId,financeEligibility:true,items:brandId==='TORO'?[{sku:'72530',zero:true}]:[{sku:'4313 011 2121 US',zero:false}]})};};
  await p.loadFinanceCatalog(rows);assert.equal(p.matches(rows[0],'zero'),true);assert.equal(p.matches(rows[1],'zero',[{...program,BrandID:'STIHL',Group_ALL_STIHL:'T'}]),false);
  global.fetch=async()=>({ok:true,json:async()=>({ok:true,brandId:'TORO',items:[]})});
  await assert.rejects(p.loadFinanceCatalog(rows));assert.equal(p.matches(rows[0],'zero',[program]),false);
 }finally{global.fetch=saved;}
});
test('special programs require customer discount and equipment eligibility, without NALP or dealer rebate qualification',()=>{
 assert.equal(p.matches({...base,FirstRespondersDiscount:'100'},'responders'),true);
 assert.equal(p.matches({...base,FirstRespondersRebate:'100'},'responders'),false);
 assert.equal(p.matches({...base,FleetTier1Rebate:'100'},'fleet'),false);
 assert.equal(p.matches({...base,FleetTier2Discount:'100'},'fleet'),true);
 assert.equal(p.matches({...base,FleetEligible:'F',FleetTier2Discount:'100'},'fleet'),false);
 assert.equal(p.matches({...base,Active:'F',FirstRespondersDiscount:'100'},'responders'),false);
 assert.deepEqual(Object.keys(p.views),['sale','zero','coming','dealer']);
});
test('published Toro data carries November rebates and compatible 0% finance without spreadsheet errors',()=>{
 const root=path.resolve(__dirname,'..'),read=name=>parse(fs.readFileSync(path.join(root,'brands/toro/data/'+name+'.csv'),'utf8'));
 const products=read('products'),finance=read('finance-programs'),row=products.rows.find(r=>r.SKU==='72530');
 for(const table of [products,finance]){assert.ok(table.headers.every(h=>!isPrivate(h)));assert.ok(table.rows.every(r=>Object.values(r).every(v=>!/^#(?:VALUE!|REF!|N\/A)/.test(v))));}
 assert.equal(row.RebateToCustomer,'1000');assert.equal(row.RebateStartDate,'2026-11-01');assert.equal(p.matches(row,'coming',finance.rows,'2026-10-31'),true);
 assert.equal(p.matches(row,'coming',finance.rows,'2026-11-01'),false);assert.equal(p.matches(row,'current',finance.rows,'2026-11-01'),true);
 const bundle=JSON.parse(fs.readFileSync(path.join(root,'data/marketplace-catalog.json'),'utf8'));assert.equal(bundle.financeSources.length,8);assert.equal(bundle.financeSources.find(s=>s.brand==='TORO').rows.length,finance.rows.length);
});

test('initial zero URL loads finance flags before URL state is applied on every shopping route',async()=>{
 const vm=require('node:vm');
 for(const file of ['universal/marketplace.js','shop-by-product.html','shop-by-brand.html']){
  const source=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),start=source.indexOf('  async function ensurePromotionPrograms('),end=source.indexOf('  function renderPromotionControls()',start);
  let finance=0,special=0;const DATA={products:[]};
  await vm.runInNewContext(source.slice(start,end)+";ensurePromotionPrograms('zero');",{state:{promoView:'current'},DATA,window:{WestEndPromotions:{loadFinanceCatalog:async()=>{finance++;},loadProgramCatalog:async()=>{special++;}}}});
  assert.equal(finance,1,file);assert.equal(special,0,file);assert.equal(DATA.promotionProgramsError,false,file);
 }
});

test('Sale / Discount includes active public sale prices and customer rebates across brands',()=>{
 const sale={...base,MSRP:'1500',SalePrice:'1200',SaleStartDate:'2026-12-01',SaleEndDate:'2026-12-31'};
 const day='2026-12-08';
 assert.equal(p.matches(sale,'sale',[],day),true);
 assert.equal(p.matches({...sale,SaleStartDate:'2026-12-10'},'sale',[],day),false);
 assert.equal(p.matches({...sale,BrandID:'STIHL',SalePrice:'0',RebateToCustomer:'100',RebateStartDate:'2026-12-01'},'sale',[],day),true);
 assert.equal(p.matches({...sale,BrandID:'HONDA',SaleStartDate:'',SaleEndDate:''},'sale',[],day),true);
 assert.equal(p.matches({...sale,SalePrice:'0',MinimumDealerProfit:'100'},'sale',[],day),false);
});

test('the Shop by Product tile grid uses the shopping catalog and shows only current promoted categories in promotion mode',()=>{
 const vm=require('node:vm');
 const page=fs.readFileSync(path.resolve(__dirname,'../shop-by-product.html'),'utf8');
 const slice=(from,to)=>page.slice(page.indexOf('  function '+from+'('),page.indexOf('  '+to));
 const data=[
  {Category:'Augers',Active:'T'},
  {Category:'Mowers',Active:'T',sale:true},
  {Category:'Concrete Saws',Active:'T',dealer:true},
  {Category:'Compact Tractors',Active:'T',zero:true},
  {Category:'Snow Blowers',Active:'T',coming:true},
  {Category:'Blowers',Active:'F',sale:true}
 ];
 const state={shopMode:'equipment',brand:new Set(),availability:new Set(),specFilters:new Map(),hpRanges:new Set(),packageComponents:new Set(),promoOnly:true,promoView:'group'};
 const {marketplaceHasSelection,categoryBrowseRows,categoryTileAttributes}=vm.runInNewContext(
  slice('marketplaceHasSelection','function marketplaceFamilyMatches(')+slice('categoryBrowseRows','function renderTopFilters(')+
  ';({marketplaceHasSelection,categoryBrowseRows,categoryTileAttributes});',{
   window:{},state,DATA:{products:data},clean:v=>String(v??'').trim(),truthy:v=>v==='T',esc:String,
   marketplaceRowHasPromo:(row,view=state.promoView)=>view==='group'?row.sale||row.zero:row[view]
  });
 assert.equal(marketplaceHasSelection(),false);
 assert.deepEqual(categoryBrowseRows().map(row=>row.Category),['Mowers','Concrete Saws','Compact Tractors']);
 assert.match(categoryTileAttributes('Concrete Saws',[data[2]]),/data-category-promo="dealer"/);
 assert.doesNotMatch(categoryTileAttributes('Mowers',[data[1]]),/data-category-promo/);
 state.category='Mowers';assert.equal(marketplaceHasSelection(),true);
 state.promoView='coming';assert.deepEqual(categoryBrowseRows().map(row=>row.Category),['Snow Blowers']);
 state.promoOnly=false;assert.deepEqual(categoryBrowseRows().map(row=>row.Category),data.slice(0,5).map(row=>row.Category));
});

test('older Promotions URLs open the same shopping page with the requested promotion and group',()=>{
 const vm=require('node:vm');
 const redirect=fs.readFileSync(path.resolve(__dirname,'../promotions.html'),'utf8').match(/<script>([\s\S]+?)<\/script>/)[1];
 for(const [query,expected] of [['','?promo=group'],['?promo=dealer&category=Concrete+Saws','?promo=dealer&category=Concrete+Saws']]){
  const href='https://westendpower.github.io/westendpower-marketplace/promotions.html'+query;
  let target;
  vm.runInNewContext(redirect,{URL,URLSearchParams,location:{href,search:query,hash:'',replace:url=>{target=new URL(url);}}});
  assert.equal(target.pathname,'/westendpower-marketplace/shop-by-product.html');
  assert.equal(target.search,expected);
 }
});

test('manufacturer offers at listed MSRP qualify only during a complete published promotion window',()=>{
 const kits=[['GA01 011 6911 US','119.99'],['GA05 011 6911 US','219.99'],['GA04 011 6911 US','389.99']];
 for(const [SKU,MSRP] of kits){
  const kit={...base,BrandID:'STIHL',ProductType:'Kit',SKU,MSRP,SalePrice:MSRP,SaleStartDate:'2026-10-01',SaleEndDate:'2026-12-31'};
  assert.equal(p.matches(kit,'coming',[],'2026-09-30'),true);
  assert.equal(p.matches(kit,'sale',[],'2026-10-01'),true);
  assert.equal(p.matches(kit,'group',[],'2026-12-31'),true);
  assert.equal(p.matches(kit,'sale',[],'2027-01-01'),false);
  assert.equal(p.matches({...kit,SaleStartDate:''},'sale',[],'2026-12-08'),false);
  assert.equal(p.matches({...kit,SaleEndDate:'1900-01-00'},'sale',[],'2026-12-08'),false);
  assert.equal(p.matches({...kit,SalePrice:'0'},'sale',[],'2026-12-08'),false);
  assert.match(p.offerLabels(kit,'coming',[],'2026-09-30')[0],/^Promotion price \$/);
 }
});

test('active public price cuts qualify without a date and expired price cuts do not',()=>{
 const day='2026-12-08';
 assert.equal(p.matches(base,'sale',[],day),true);
 assert.equal(p.matches({...base,SaleEndDate:'2026-12-07'},'sale',[],day),false);
 assert.equal(p.matches({...base,SalePrice:base.MSRP},'sale',[],day),false);
});

test('battery package savings use the actual quantities and current individual public prices',()=>{
 require('../universal/package-components.js');
 const day='2026-12-08';
 const tool={BrandID:'STIHL',SKU:'TOOL',Active:'T',Model:'Test',ProductType:'Tool',MSRP:'100'};
 const kit={...tool,SKU:'KIT',PowerType:'Battery',ProductType:'Kit',MSRP:'175'};
 const battery={SKU:'BATTERY',Active:'T',MSRP:'35',SalePrice:'30'};
 const charger={SKU:'CHARGER',Active:'T',MSRP:'30'};
 const packageRow={ParentSKU:'KIT',ToolSKU:'TOOL',BatterySKU1:'BATTERY',BatteryQty1:'2',ChargerSKU1:'CHARGER'};
 const products=[tool,kit];
 p.indexBatteryKits(products,{STIHL:{packages:[packageRow],batteries:[battery],chargers:[charger]}});
 assert.equal(p.matches(kit,'sale',[],day),true);
 assert.equal(p.matches(kit,'coming',[],day),false);
 battery.SalePrice='20';
 assert.equal(p.matches(kit,'sale',[],day),false);
 assert.equal(p.matches({...kit,SKU:'INCOMPLETE'},'sale',[],day),false);
});
