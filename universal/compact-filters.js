/* One two-row filter control for every filtered shopping page. */
(() => {
 'use strict';
 const clean=v=>String(v??'').trim(),esc=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const collator=new Intl.Collator(undefined,{numeric:true});
 let renderMemo;
 const hostMarkup=new WeakMap();
 const unique=values=>[...new Set(values.map(clean).filter(Boolean))].sort((a,b)=>collator.compare(a,b));
 function seriesOrder(rows,values){
  const ranks=new Map(),positions=new Map();
  rows.forEach((row,index)=>{
   const series=clean(row.Series),raw=clean(row.__wepWorkbookSortOrder??row.SortOrder),rank=raw!==''&&Number.isFinite(Number(raw))?Number(raw):Infinity;
   if(!positions.has(series))positions.set(series,index);
   ranks.set(series,Math.min(ranks.get(series)??Infinity,rank));
  });
  return values.sort((a,b)=>((ranks.get(a)??Infinity)-(ranks.get(b)??Infinity))||((positions.get(a)??Infinity)-(positions.get(b)??Infinity))||collator.compare(a,b));
 }
 const workbookSpecButtonPrefix='B11-';
 // Position zero keeps feature filters out of the existing package-column discovery.
 const workbookFeaturePrefix='P0-';
 const featureSlots=['P1','P2','P3'];
 const isWorkbookFeature=field=>field.startsWith(workbookFeaturePrefix);
 const factoryLabel=field=>field.replace(/^P\d+-/i,'');
 const labelKey=label=>clean(label).replace(/\s+/g,' ').toLowerCase();
 function applyWorkbookFeatureButtons(rows){
  const fields=new Map();
  return rows.map(row=>{
   let product=row;
   const labels=featureSlots.map(slot=>clean(row[slot])).filter(label=>label&&!/^(T|F|TRUE|FALSE|Y|N|YES|NO|0|1)$/i.test(label));
   for(const [field,value] of Object.entries(row)){
    if(/^P[1-9]\d*-.+/i.test(field)&&/^(T|TRUE|Y|YES|1)$/i.test(clean(value)))labels.push(factoryLabel(field));
   }
   for(const value of labels){
    const label=clean(value).replace(/\s+/g,' ');
    if(!label)continue;
    const key=labelKey(label);
    if(!fields.has(key))fields.set(key,workbookFeaturePrefix+label);
    if(product===row)product={...row};
    product[fields.get(key)]='T';
   }
   return product;
  });
 }
 function applyWorkbookSpecButtons(rows){
  const fields=new Map();
  const slots=Array.from({length:10},(_,index)=>'B'+(index+1));
  if(!rows.some(row=>slots.some(slot=>clean(row[slot]))))return rows;
  const fieldKey=(row,label)=>JSON.stringify([clean(row.Category),labelKey(label)]);

  return rows.map(row=>{
   const labels=slots.map(slot=>labelKey(row[slot])).filter(Boolean);
   if(!labels.length)return row;

   const values=new Map();
   for(let i=1;i<=10;i++){
    const label=clean(row['SpecLabel'+i]),value=clean(row['SpecValue'+i]);
    const key=labelKey(label);
    if(key&&value&&!values.has(key))values.set(key,{label,value});
   }
   let product=row;
   for(const key of new Set(labels)){
    const spec=values.get(key);
    if(!spec)continue;
    const id=fieldKey(row,key);
    // A stable filter identifier lets the same label appear in any B slot.
    if(!fields.has(id))fields.set(id,workbookSpecButtonPrefix+spec.label);
    const field=fields.get(id);
    if(clean(product[field]))continue;
    if(product===row)product={...row};
    product[field]=spec.value;
   }
   return product;
  });
 }
 function applyWorkbookButtons(rows){
  return applyWorkbookFeatureButtons(applyWorkbookSpecButtons(rows));
 }
 function deckValue(row){
  if(clean(row.CuttingWidth))return clean(row.CuttingWidth);
  for(const [field,value] of Object.entries(row))if(/^[BF]\d+-(?:cutting width|deck size|deck width|mower deck)$/i.test(field)&&clean(value))return clean(value);
  for(let i=1;i<=10;i++)if(/^(?:cutting width|deck size|deck width|mower deck)$/i.test(clean(row['SpecLabel'+i])))return clean(row['SpecValue'+i]);
  return '';
 }
 const groups=[['series','Series','seriesFilter','ignoreSeries',r=>clean(r.Series)],['use','Use','use','ignoreUse',r=>clean(r.Use)],['deck','Deck Size','deck','ignoreDeck',deckValue],['power','Power Type','power','ignorePower',r=>clean(r.PowerType)]];
 let open='',current,lastPower='',lastSubcategory='';
 function seriesHeading(context){
  const rows=context.rows.filter(r=>context.matches(r,{ignoreSeries:true,ignoreModel:true,ignorePower:true,ignoreUse:true,ignoreDeck:true,ignorePackage:true,ignorePromo:true,ignoreSpecifications:true})).filter(r=>clean(r.Series));
  return rows.length&&rows.every(r=>/^battery$/i.test(clean(r.PowerType))&&clean(r.System)&&clean(r.System)===clean(r.Series))?'Battery Series':'Series';
 }
 function builderGroups(context){
  if(renderMemo?.context===context&&renderMemo.groups)return renderMemo.groups;
  const {state}=context;
  const series=[...groups[0]];series[1]=seriesHeading(context);
  const list=[['category','Category','category','ignoreCategory',r=>clean(r.Category)],['subcategory','Subcategory','subcategory','ignoreSubcategory',r=>clean(r.SubCategory)],groups[3],series,groups[1],groups[2]];
  for(const spec of context.specGroups||[]){
   if(context.categoryLayout&&!isSpecButtonField(spec.field))continue;
   list.push(['spec:'+spec.field,spec.label,'','ignoreField',r=>clean(r[spec.field]),spec.field]);
  }
  if(!context.categoryLayout&&((context.packageGroups||[]).length||[...(state.packageComponents||[])].some(field=>!isWorkbookFeature(field))))list.push(['packages','Packages','','ignorePackage',null]);
  if(context.powerContext&&state.seriesOrEngine)list.push(['context',context.powerContext.label,'seriesOrEngine','ignoreContext',r=>clean(r[context.powerContext.field])]);
  if(renderMemo?.context===context)renderMemo.groups=list;
  return list;
 }
 function builderSelected(group,state){
  if(group[0]==='packages')return [...(state.packageComponents||[])].filter(field=>!isWorkbookFeature(field));
  if(group[5])return [...(state.specFilters?.get(group[5])||[])];
  return clean(state[group[2]])?[clean(state[group[2]])]:[];
 }
 function builderScope(context,includeSubcategories){
  const memo=renderMemo?.context===context?renderMemo:null;
  const key=includeSubcategories?'scopeRows':'subcategoryRows';
  const ignored={ignoreCategory:true,ignoreSubcategory:includeSubcategories,ignoreSeries:true,ignoreModel:true,ignorePower:true,ignoreUse:true,ignoreDeck:true,ignoreContext:true,ignorePackage:true,ignorePromo:true,ignoreSpecifications:true};
  if(memo?.[key])return memo[key];
  const rows=context.rows.filter(r=>context.matches(r,ignored));
  if(memo)memo[key]=rows;
  return rows;
 }
 function builderOptions(context,group,scope=false){
  const rows=scope?builderScope(context,scope==='all'):context.rows.filter(r=>context.matches(r,{[group[3]]:group[5]||true}));
  if(group[0]==='packages')return (context.packageGroups||[]).filter(g=>rows.some(r=>/^(T|TRUE|Y|YES|1)$/i.test(clean(r[g.field])))).map(g=>g.field);
  return unique(rows.map(group[4]));
 }
 function subcategoryButtons(context){
  const group=builderGroups(context).find(g=>g[0]==='subcategory');
  const values=unique([...builderOptions(context,group,'all'),context.state.subcategory]);
  return values.map(value=>'<button type="button" class="market-chip'+(context.state.subcategory===value?' active':'')+'" data-compact-choice="subcategory" data-value="'+esc(value)+'" aria-pressed="'+(context.state.subcategory===value)+'">'+esc(value)+'</button>').join('');
 }
 function groupButtons(list,state){
  return list.map(group=>{
   const selected=builderSelected(group,state),suffix=selected.length?(group[5]||group[0]==='packages'?' ('+selected.length+')':': '+selected[0]):'';
   return '<button type="button" class="market-chip wep-filter-group'+(open===group[0]?' active':'')+'" data-compact-group="'+esc(group[0])+'" aria-expanded="'+(open===group[0])+'">'+esc(group[1]+suffix)+'</button>';
  }).join('');
 }
 function choiceButton(group,value,label,active){
  return '<button type="button" class="market-chip'+(active?' active':'')+'" data-compact-choice="'+esc(group)+'" data-value="'+esc(value)+'" aria-pressed="'+active+'">'+esc(label)+'</button>';
 }
 function groupChoices(context,group,additional=''){
  if(!group)return '';
  const selected=builderSelected(group,context.state),available=new Set(builderOptions(context,group)),values=unique([...available,...selected]);
  if(group[0]==='series')seriesOrder(context.rows,values);
  const label=value=>group[0]==='packages'?(context.packageGroups||[]).find(g=>g.field===value)?.label||value:value;
  const button=(value,name,active)=>choiceButton(group[0],value,name,active);
  const allLabel=({category:'Categories',series:group[1],power:'Power Types',use:'Uses',deck:'Deck Sizes',packages:'Packages'})[group[0]]||group[1];
  return '<div class="wep-filter-options" role="group" aria-label="'+esc(group[1])+' options">'+((values.length||!additional)?button('','All '+allLabel,!selected.length)+values.map(v=>button(v,label(v),selected.includes(v))).join(''):'')+additional+'</div>';
 }
 function seriesMenu(context){
  const group=builderGroups(context).find(g=>g[0]==='series');
  const components=context.componentChoices||'';
  if(!components&&!context.state.seriesFilter&&!builderOptions(context,group).length)return {button:'',choices:''};
  const heading=[...group];
  if(components)heading[1]='Series, Batteries & Chargers';
  return {
   button:groupButtons([heading],context.state),
   choices:open==='series'?groupChoices(context,group,components):''
  };
 }
 const powerOrder=['manual','electric','battery','gas','diesel','hybrid','kerosene','natural gas','propane','tow-behind'];
 function primaryPowerButtons(context){
  const rank=value=>{const index=powerOrder.indexOf(value.toLowerCase());return index<0?powerOrder.length:index;};
  const {state,rows,matches}=context;
  const available=rows.filter(row=>matches(row,{ignorePower:true,ignoreContext:true,ignoreSeries:true,ignoreModel:true}));
  const values=unique([...available.map(row=>row.PowerType),state.power]).sort((a,b)=>rank(a)-rank(b)||collator.compare(a,b));
  if(!values.length)return '';
  return '<div class="wep-category-power" role="group" aria-label="Power Type">'+values.map(value=>choiceButton('power',value,value,state.power===value)).join('')+'</div>';
 }
 function factoryOptionButtons(context){
  const selected=context.state.packageComponents||new Set();
  const fields=new Map();
  for(const row of builderScope(context,false)){
   for(const field of Object.keys(row))if(isWorkbookFeature(field))fields.set(labelKey(factoryLabel(field)),field);
  }
  for(const field of selected)fields.set(labelKey(factoryLabel(field)),field);
  const buttons=unique([...fields.values()]).sort((a,b)=>collator.compare(factoryLabel(a),factoryLabel(b)))
   .map(field=>choiceButton('feature',field,factoryLabel(field),selected.has(field))).join('');
  return buttons?'<div class="wep-category-factory" role="group" aria-label="Factory Installed">'+buttons+'</div>':'';
 }
 function selectedOptionsMarkup(state){
  const choices=[];
  if(state.power)choices.push(['power',state.power,state.power,'Power Type']);
  if(state.seriesFilter)choices.push(['seriesFilter',state.seriesFilter,state.seriesFilter,'Series']);
  for(const [field,values] of state.specFilters){
   if(!isSpecButtonField(field))continue;
   for(const value of values)choices.push([field,value,value,field.replace(/^B\d+-/i,'')]);
  }
  for(const field of state.packageComponents)choices.push(['package',field,factoryLabel(field),'Factory Installed']);
  return choices.length?'<strong>Selected Options</strong>'+choices.map(([field,value,label,group])=>
   '<button type="button" data-compact-remove="'+esc(field)+'" data-value="'+esc(value)+'" aria-label="'+esc('Remove '+group+': '+label)+'">'+esc(label)+' <span aria-hidden="true">×</span></button>'
  ).join(''):'';
 }
 const isSpecButtonField=field=>field.startsWith(workbookSpecButtonPrefix);
 function renderSelectedOptions(host,state){
  if(!host)return;
  const html=state.category&&state.shopMode==='equipment'?selectedOptionsMarkup(state):'';
  updateHost(host,html);
  host.hidden=!html;
 }
 function clearCategoryFilters(state,keepBrand){
  for(const key of ['subcategory','seriesFilter','modelFilter','power','use','deck','seriesOrEngine','width','search','packageFilter','openBFilter','seriesModelView'])state[key]='';
  state.seriesModelOpen=false;
  state.promoOnly=false;
  state.promoView='sale';
  state.buyOnline=false;
  state.specFilters.clear();
  state.packageComponents.clear();
  state.hpRanges?.clear();
  state.availability?.clear();
  if(!keepBrand)state.brand?.clear();
  open='';
 }
 function builderMarkup(context){
  const {state,categoryLayout}=context;
  const subcategories=subcategoryButtons(context);
  const showSpecs=!categoryLayout||state.subcategory||!subcategories||builderGroups(context).some(group=>group[5]&&state.specFilters?.get(group[5])?.size);
  const list=builderGroups(context).filter(group=>{
   if(group[0]==='subcategory'||(categoryLayout&&group[0]==='category')||(group[5]&&!showSpecs))return false;
   const values=builderOptions(context,group,categoryLayout?'subcategory':'all'),selected=builderSelected(group,state);
   if(group[0]==='category')return values.length>1||(!values.length&&selected.length);
   return values.length||selected.length;
  });
  if(!list.some(group=>group[0]===open)&&!(categoryLayout&&open==='series'))open='';
  const selected=list.find(group=>group[0]===open);
  const allModels='<button type="button" class="market-chip'+(!state.seriesFilter&&!state.modelFilter&&!state.subcategory&&(!categoryLayout||!state.power)?' active':'')+'" data-compact-action="models">All Models</button>';
  const promos=context.promotionControl??'<a class="market-chip market-promotions-link" href="promotions.html">Promotions</a>';
  const actions=(context.componentControls||'')+promos;
  if(!categoryLayout){
   const top=allModels+subcategories+groupButtons(list.filter(group=>group[0]!=='power'),state)+actions;
   return {main:'<div class="wep-filter-top" aria-label="Equipment filters">'+top+'</div>'+groupChoices(context,selected)};
  }
  const specs=list.filter(group=>group[5]);
  const series=seriesMenu(context);
  const standard=list.filter(group=>!group[5]&&group[0]!=='series'&&group[0]!=='power');
  const specButtons=groupButtons(specs,state);
  const power=primaryPowerButtons(context);
  const secondRow=specButtons||power?'<div class="wep-filter-top wep-category-toolbar wep-filter-specs">'+(specButtons?'<div class="wep-category-specifications" role="group" aria-label="Specifications">'+specButtons+'</div>':'')+power+'</div>':'';
  const clear='<button type="button" class="market-chip" data-compact-action="clear" aria-label="Clear category filters">Clear</button>';
  return {
   main:'<div class="wep-filter-top wep-category-toolbar"><div class="wep-category-subcategories" role="group" aria-label="Subcategories">'+clear+subcategories+series.button+promos+'</div>'+factoryOptionButtons(context)+'</div>'+secondRow+(series.choices||groupChoices(context,selected?.[5]?selected:null)),
   extra:standard.length?'<div class="wep-filter-top" role="group" aria-label="Equipment filters">'+groupButtons(standard,state)+'</div>'+groupChoices(context,standard.includes(selected)?selected:null):''
  };
 }
 function buildMarkup(context){
  if(context.generated||context.categoryLayout)return builderMarkup(context);
  const {rows,state,matches}=context;
  const scope=rows.filter(r=>matches(r,{ignoreSeries:true,ignoreModel:true,ignoreUse:true,ignoreDeck:true,ignorePower:true}));
  const useValues=unique([...scope.map(r=>r.Use),state.use]);
  const uses=['Residential','Commercial',...useValues.filter(v=>!['Residential','Commercial'].includes(v))].map(v=>'<button type="button" class="market-chip'+(state.use===v?' active':'')+'" data-compact-choice="use" data-value="'+esc(v)+'" aria-pressed="'+(state.use===v)+'">'+esc(v)+'</button>').join('');
  const top=groups.filter(g=>g[0]!=='use').map(([id,label,key])=>{
   return '<button type="button" class="market-chip wep-filter-group'+(open===id?' active':'')+'" data-compact-group="'+id+'" aria-expanded="'+(open===id)+'">'+esc(label)+(state[key]?': '+esc(state[key]):'')+'</button>';
  });
  const selected=groups.find(g=>g[0]===open);
  let choices='';
  if(selected){
   const [id,label,key,ignore,value]=selected,available=new Set(rows.filter(r=>matches(r,{[ignore]:true,ignoreModel:id==='series'})).map(value)),all=unique([...available,state[key]]);
   if(id==='series')seriesOrder(scope,all);
   choices='<div class="wep-filter-options" role="group" aria-label="'+esc(label)+' options"><button type="button" class="market-chip'+(!state[key]?' active':'')+'" data-compact-choice="'+id+'" data-value="">All '+esc(({series:'Series',use:'Uses',deck:'Deck Sizes',power:'Power Types'})[id])+'</button>'+all.map(v=>'<button type="button" class="market-chip'+(state[key]===v?' active':'')+'" data-compact-choice="'+id+'" data-value="'+esc(v)+'"'+(!available.has(v)&&state[key]!==v?' disabled':'')+'>'+esc(v)+'</button>').join('')+'</div>';
  }
  return {main:'<div class="wep-filter-top" aria-label="Equipment filters">'+uses+top.join('')+(context.componentControls||'')+'</div>'+choices};
 }
 function filterMarkup(context){
  const previous=renderMemo;renderMemo={context};
  try{return buildMarkup(context);}finally{renderMemo=previous;}
 }
 function markup(context){return filterMarkup(context).main;}
 function updateHost(host,html){
  const previous=hostMarkup.get(host);
  if(previous?.html!==html||previous?.firstChild!==host.firstChild){
   host.innerHTML=html;
   hostMarkup.set(host,{html,firstChild:host.firstChild});
  }
 }
 function render(context){
  if(context.categoryLayout){
   if(context.state.subcategory!==lastSubcategory)open='';
  }else if(context.generated){
   if(context.state.subcategory!==lastSubcategory)open='power';
   if(!current&&context.state.power)open='power';
   if(context.state.power==='Battery'&&lastPower!=='Battery')open='series';
  }
  lastPower=context.state.power;lastSubcategory=context.state.subcategory;current=context;
  const {main,extra=''}=filterMarkup(context);
  for(const host of context.hosts.filter(Boolean))updateHost(host,main);
  if(context.extraHost){
   context.extraHost.closest('details').hidden=!extra;
   updateHost(context.extraHost,extra);
  }
 }
 function selectSubcategory(state,subcategory){
  if(state.subcategory===subcategory)return;
  state.subcategory=subcategory;
  state.seriesFilter='';state.modelFilter='';state.power='';state.use='';state.deck='';state.seriesOrEngine='';
  state.specFilters.clear();state.packageComponents.clear();state.hpRanges?.clear();
  open='';
 }
 document.addEventListener('change',event=>{
  if(!current||!event.target.matches?.('[data-brand]')||!document.querySelector('#market-refine.wep-compact-active'))return;
  // Run after the shopping handler has applied the customer's brand selection.
  queueMicrotask(()=>{if(current)render(current);});
 });
 document.addEventListener('click',event=>{
  const group=event.target.closest('[data-compact-group]'),choice=event.target.closest('[data-compact-choice]'),action=event.target.closest('[data-compact-action]');
  const removed=event.target.closest('[data-compact-remove]');
  if(!current||(!group&&!choice&&!action&&!removed)||![...current.hosts,current.extraHost,current.selectionHost].some(host=>host?.contains(group||choice||action||removed)))return;
  event.preventDefault();
  if(removed){
   const {compactRemove:field,value}=removed.dataset,state=current.state;
   if(field==='package')state.packageComponents.delete(value);
   else if(field==='power'||field==='seriesFilter')state[field]='';
   else{
    const values=state.specFilters.get(field);
    values?.delete(value);
    if(!values?.size)state.specFilters.delete(field);
   }
   current.changed();
   return;
  }
  if(current.categoryLayout&&action){
   clearCategoryFilters(current.state,current.keepBrand||current.generated);
   current.cleared?.();
   current.changed();
   return;
  }
  if(current.categoryLayout&&choice?.dataset.compactChoice==='subcategory'){
   selectSubcategory(current.state,choice.dataset.value);
   current.changed();
   return;
  }
  if(action){
   current.state.seriesFilter='';
   current.state.modelFilter='';
   if(current.generated||current.categoryLayout){current.state.subcategory='';current.state.power='';open='power';}else open='';
   current.changed();
   return;
  }
  if(group){open=open===group.dataset.compactGroup?'':group.dataset.compactGroup;render(current);return;}
  if(choice.dataset.compactChoice==='subcategory'){current.state.subcategory=choice.dataset.value;open='power';current.changed();return;}
  if(choice.dataset.compactChoice==='feature'){
   const field=choice.dataset.value,selected=current.state.packageComponents;
   if(selected.has(field))selected.delete(field);
   else selected.add(field);
   current.changed();
   return;
  }
  if(current.categoryLayout&&choice.dataset.compactChoice==='power'){
   const state=current.state,value=choice.dataset.value;
   state.power=state.power===value?'':value;
   state.seriesFilter='';state.modelFilter='';state.seriesOrEngine='';
   current.changed();
   return;
  }
  if(current.generated||current.categoryLayout){
   const selected=builderGroups(current).find(g=>g[0]===choice.dataset.compactChoice);if(!selected)return;
   const value=choice.dataset.value||'';
   if(selected[0]==='packages'){
    const values=current.state.packageComponents;
    if(!value){
     for(const field of builderSelected(selected,current.state))values.delete(field);
    }else if(values.has(value))values.delete(value);
    else values.add(value);
   }
   else if(selected[5]){const filters=current.state.specFilters;if(!value)filters.delete(selected[5]);else{const values=filters.get(selected[5])||new Set();values.has(value)?values.delete(value):values.add(value);if(values.size)filters.set(selected[5],values);else filters.delete(selected[5]);}}
   else current.state[selected[2]]=current.state[selected[2]]===value?'':value;
   if(selected[0]==='power'&&current.state.power==='Battery')open='series';
   current.changed();return;
  }
  const selected=groups.find(g=>g[0]===choice.dataset.compactChoice);if(!selected)return;
  const value=choice.dataset.value||'',key=selected[2];current.state[key]=current.state[key]===value?'':value;
  current.changed();
 });
 window.WEPCompactFilters={render,markup,renderSelectedOptions,deckValue,applyWorkbookSpecButtons:applyWorkbookButtons,reset(){open='';}};
})();
