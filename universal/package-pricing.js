/* Workbook package contents and compatible components; no component prices are inferred. */
(() => {
 'use strict';
 const clean=v=>String(v??'').trim(),key=v=>clean(v).replace(/\s+/g,'').toUpperCase();
 const batteryKey=v=>key(v).replace(/^(AP\d+)\.0(PC?)$/,'$1$2');
 const esc=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const yes=v=>/^(T|TRUE|YES|Y|1|X)$/i.test(clean(v));
 const usable=r=>(!clean(r.Active)||yes(r.Active))&&clean(r.SKU)&&! /^(STOP|REFERENCE_ONLY|0000 000 0000)$/i.test(clean(r.SKU));
 const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n);
 const number=v=>{const n=Number(clean(v).replace(/[$,]/g,''));return Number.isFinite(n)?n:0;};
 const qty=v=>{const n=clean(v)?Number(v):1;return Number.isInteger(n)&&n>0&&n<=99?n:0;};
 const models=new Map(),states=new Map(),contexts=new Map();
 const Kit=window.WEPKitComponents;
 const signature=parts=>parts.map(p=>key(p.row.SKU)+'*'+p.qty).sort().join('|');
 const addParts=(a,b)=>[...a,...b];
 function packageParts(row,type,rows){
  const result=[];let invalid=false;
  for(const field of Object.keys(row).filter(h=>new RegExp('^'+type+'SKU\\d+$','i').test(h))){
   if(!clean(row[field]))continue;
   const suffix=field.match(/\d+$/)[0],component=rows.find(r=>key(r.SKU)===key(row[field])),amount=qty(row[type+'Qty'+suffix]);
   if(!component||!usable(component)||!amount){invalid=true;continue;}
   const previous=result.find(p=>key(p.row.SKU)===key(component.SKU));if(previous)previous.qty+=amount;else result.push({row:component,qty:amount});
  }
  return invalid?null:result;
 }
 function options(rows,type,compat,packages){
  const matchKey=type==='Battery'?batteryKey:key;
  const ids=new Set();for(const r of compat)for(let i=1;i<=30;i++)if(clean(r[type+'ID'+i]))ids.add(matchKey(r[type+'ID'+i]));
  const values=new Map(),insert=parts=>{if(parts?.length)values.set(signature(parts),parts);};
  for(const row of rows.filter(usable)){
   const explicit=ids.has(matchKey(row.SKU));
   const preferred=clean(row[type+'ID'])||!rows.some(other=>usable(other)&&clean(other[type+'ID'])&&matchKey(other[type+'ID'])===matchKey(row.Model));
   if(explicit||(preferred&&[row[type+'ID'],row.Model].some(v=>ids.has(matchKey(v)))))insert([{row,qty:1}]);
  }
  for(const p of packages){const parts=p[type.toLowerCase()];insert(parts);for(const part of parts)insert([{row:part.row,qty:1}]);}
  for(const r of compat){const id=matchKey(r['Recommended'+type+'ID1']),amount=qty(r['Recommended'+type+'Qty1']);const row=id&&rows.find(x=>usable(x)&&[x.SKU,x[type+'ID'],x.Model].some(v=>matchKey(v)===id));if(row&&amount)insert([{row,qty:amount}]);}
  return [...values.values()].sort((a,b)=>a[0].row[type+'ID']?.localeCompare(b[0].row[type+'ID']||'',undefined,{numeric:true})||signature(a).localeCompare(signature(b)));
 }
 function barChoices(f){
  if(key(f.brand)!=='STIHL'||!/^chainsaws?$/i.test(clean(f.category)))return [];
  const sizes=new Map();
  for(const variant of [...f.variants].sort((a,b)=>number(a.marketplaceRow?.SortOrder)-number(b.marketplaceRow?.SortOrder))){
   if(variant.recommendedPackage||/kit|package/i.test(variant.type)||!(variant.price>0)||!usable({...variant.marketplaceRow,SKU:variant.sku}))continue;
   const size=Number(clean(variant.description).match(/(\d+(?:\.\d+)?)\s*["\u2033\u201d]/)?.[1]);
   if(size>0&&!sizes.has(size))sizes.set(size,variant);
  }
  return sizes.size>1?[...sizes].sort((a,b)=>a[0]-b[0]):[];
 }
 const stateKey=(f,c)=>c.dealerOffer?JSON.stringify([f.key,c.dealerOffer.key]):f.key;
 function model(f,c,barSku=states.get(stateKey(f,c))?.barSku){
  if(!/battery/i.test(f.power)||c.selectedStock(f)||window.WestEndEquipmentPackages?.hasIncludedBattery?.(f,c))return null;
  const source=c.DATA.componentSources?.[key(f.brand)]||(key(f.brand)==='STIHL'?{batteries:c.DATA.batteries,chargers:c.DATA.chargers,compatibility:c.DATA.compatibility,packages:c.DATA.packages||[]}:null);
  if(!source)return null;
  const bars=barChoices(f),selectedSku=barSku||c.selectedPriceVariant(f)?.sku;
  const tool=bars.length?(bars.find(([,v])=>key(v.sku)===key(selectedSku))||bars[0])[1]:
   f.variants.find(v=>!v.recommendedPackage&&!/kit|package/i.test(v.type)&&v.price>0);
  if(!tool)return null; // A kit-only SKU cannot be dismantled into an invented bare-tool SKU.
  const id=stateKey(f,c),cacheKey=bars.length?JSON.stringify([id,tool.sku]):id;
  if(models.has(cacheKey))return models.get(cacheKey);
  // The unit feed can omit batteries/chargers entirely. Only an explicit component
  // record overrides its published stock fields; a missing record is not zero stock.
  const inventory=c.DATA.inventoryByBrand?.get(key(f.brand)),visible=r=>{
   const record=inventory?.loaded?inventory.get(key(r.SKU).replace(/[^A-Z0-9]/g,'')):undefined;
   return !Kit||Kit.visible(r,record?.quantity);
  };
  const batteries=(source.batteries||[]).filter(visible),chargers=(source.chargers||[]).filter(visible),runtime=source.compatibility||[];
  let compat=runtime.filter(r=>(!clean(r.Active)||yes(r.Active))&&!clean(r.AttachmentSKU)&&key(r.ToolSKU)===key(tool.sku));
  if(!compat.length)compat=runtime.filter(r=>(!clean(r.Active)||yes(r.Active))&&!clean(r.AttachmentSKU)&&key(r.Model)&&key(r.Model)===key(tool.model||f.model));
  const packages=[];
  for(const row of source.packages||[]){
   if(clean(row.Active)&&!yes(row.Active))continue;
   if(bars.length&&key(row.ToolSKU||row.BaseToolSKU)!==key(tool.sku))continue;
   const variant=f.variants.find(v=>!v.recommendedPackage&&key(v.sku)===key(row.ParentSKU)&&v.price>0);if(!variant)continue;
   const battery=packageParts(row,'Battery',batteries),charger=packageParts(row,'Charger',chargers);
   if(!battery||!charger||(!battery.length&&!charger.length))continue;
   const fixed=[];let invalid=false;
   for(const type of ['Attachment','Accessory','Part']){const parts=packageParts(row,type,source[{Attachment:'attachments',Accessory:'accessories',Part:'parts'}[type]]||[]);if(parts===null){invalid=true;break;}fixed.push(...parts.map(p=>({...p,type:type.toLowerCase()})));}
   if(invalid)continue;
   packages.push({variant,battery,charger,fixed});
  }
  packages.sort((a,b)=>a.variant.price-b.variant.price);
  const batteryOptions=options(batteries,'Battery',compat,packages),chargerOptions=options(chargers,'Charger',compat,packages);
  if(!batteryOptions.length&&!chargerOptions.length&&!bars.length)return null;
  const recommended=(type,choices)=>{
   const matchKey=type==='Battery'?batteryKey:key;
   const r=compat[0]||{},id=matchKey(r['Recommended'+type+'ID1']),amount=qty(r['Recommended'+type+'Qty1']);
   return (id&&choices.find(parts=>parts.length===1&&parts[0].qty===amount&&[parts[0].row.SKU,parts[0].row[type+'ID'],parts[0].row.Model].some(v=>matchKey(v)===id)))||[];
  };
  const complete=packages.filter(p=>p.battery.length&&p.charger.length);
  const promotional=complete.find(p=>c.promoInfo(p.variant)?.savings>0),cheapest=promotional||complete[0];
  const m={tool,bars,packages,batteryOptions,chargerOptions,source,defaultPackage:cheapest,defaultBattery:cheapest?.battery||recommended('Battery',batteryOptions),defaultCharger:cheapest?.charger||recommended('Charger',chargerOptions)};
  models.set(cacheKey,m);return m;
 }
 function state(f,m,c){
  const id=stateKey(f,c);
  if(!states.has(id))states.set(id,{choice:'package',barSku:m.bars.length?m.tool.sku:null,battery:m.defaultBattery,charger:m.defaultCharger,batterySeries:m.defaultBattery.length&&Kit?Kit.batteryGroup(m.defaultBattery[0].row,f.brand):null});
  return states.get(id);
 }
 function configured(m,s,c){
  const energy=addParts(s.battery.map(p=>({...p,type:'battery'})),s.charger.map(p=>({...p,type:'charger'}))),match=m.packages.find(p=>signature(p.battery)===signature(s.battery)&&signature(p.charger)===signature(s.charger));
  const included=[...energy,...(match?.fixed||[])];let extras=[];
  try{extras=(Kit?.required({...m.tool.marketplaceRow,SKU:m.tool.sku},s.battery,m.source.requirements||[],m.source)||[]).map(p=>({...p,qty:Math.max(0,p.qty-included.filter(x=>x.type===p.type&&key(x.row.SKU)===key(p.row.SKU)).reduce((n,x)=>n+x.qty,0))})).filter(p=>p.qty>0);}catch(error){return {variant:{...m.tool,price:0},regular:0,price:0,parts:included,kit:false,error:error.message};}
  const parts=[...included,...extras];
  const priced=parts.every(p=>c.currentPrice(p.row)>0);
  const separate=m.tool.price+parts.reduce((n,p)=>n+c.currentPrice(p.row)*p.qty,0);
  const regular=m.tool.msrp>0&&parts.every(p=>number(p.row.MSRP)>0)?m.tool.msrp+parts.reduce((n,p)=>n+number(p.row.MSRP)*p.qty,0):0;
  if(match){const added=extras.reduce((n,p)=>n+c.currentPrice(p.row)*p.qty,0),price=extras.every(p=>c.currentPrice(p.row)>0)?match.variant.price+added:0,variant=extras.length?{...match.variant,recommendedPackage:true,price,packageItems:extras.map(p=>({sku:p.row.SKU,name:p.row.Description,quantity:p.qty,price:c.currentPrice(p.row)}))}:match.variant;return {variant,regular,price,parentPrice:match.variant.price,parts,extras,included,kit:true};}
  const variant={...m.tool,type:'Package',recommendedPackage:true,price:priced?separate:0,msrp:regular,sale:0,rebate:0,packageItems:parts.map(p=>({sku:clean(p.row.SKU),name:clean(p.row.BatteryID||p.row.ChargerID||p.row.Model||p.row.Description),quantity:p.qty,price:c.currentPrice(p.row)}))};
  return {variant,regular,price:priced?separate:0,parts,kit:false};
 }
 function prices(regular,price){if(!(price>0))return '<strong>Confirm price</strong>';return '<span class="pp-prices">'+(regular>price+.005?'<del>'+money(regular)+'</del>':'')+'<strong>'+money(price)+'</strong></span>';}
 function optionName(parts,type){return parts.map(p=>(/^(AS|AK|AP|AR|AL)\s*\d/i.test(clean(p.row[type+'ID']||p.row.Model))?clean(p.row[type+'ID']||p.row.Model).replace(/\s+/g,''):clean(p.row[type+'ID']||p.row.Model||p.row.ChargerName||p.row.Description))+(p.qty>1?' × '+p.qty:'')).join(' + ');}
 function compatibleCharger(parts,battery){
  if(!battery.length)return true;
  return parts.every(p=>battery.every(b=>{const ids=Object.keys(b.row).filter(h=>/^ChargerID\d+$/.test(h)).map(h=>key(b.row[h])).filter(Boolean);return !ids.length||[p.row.ChargerID,p.row.Model,p.row.SKU].some(v=>ids.includes(key(v)));}));
 }
 function componentLabel(parts,type,group){
  return parts.map(p=>{
   if(!Kit)return optionName([p],type);
   const name=Kit.shortName(p.row,group);
   return group==='PRO AP Series'?'AP'+name.replace(/\s+/g,''):name;
  }).join(' + ');
 }
 function row(f,m,s,type){
  const field=type.toLowerCase(),choices=m[field+'Options'],selected=s[field];
  const groups=new Map(),seen=new Set(),identity=parts=>parts.map(p=>key(p.row.SKU)).sort().join('|');
  choices.forEach((parts,i)=>{const id=identity(parts);if(seen.has(id))return;seen.add(id);const group=type==='Battery'?(Kit?Kit.batteryGroup(parts[0].row,f.brand):'Batteries'):'Chargers';if(!groups.has(group))groups.set(group,[]);
   const active=id===identity(selected),disabled=type==='Charger'&&!compatibleCharger(parts,s.battery);
   const label=componentLabel(parts,type,group);
   groups.get(group).push('<button type="button" data-pp-component="'+field+'" data-pp-index="'+i+'" aria-pressed="'+active+'" '+(disabled?'disabled ':'')+'title="'+esc((active?'Click to remove ':'Select ')+optionName(parts,type))+'">'+esc(label)+'</button>');
  });
  const order=['Batteries','AP / AR Series','PRO AP Series','82BD Series','CORE Series','Chargers'];
  const ordered=[...groups].sort((a,b)=>(order.indexOf(a[0])<0?99:order.indexOf(a[0]))-(order.indexOf(b[0])<0?99:order.indexOf(b[0])));
  if(type==='Charger')return '<div class="pp-energy-row"><strong class="pp-energy-heading">Chargers</strong><div role="group" aria-label="Chargers">'+ordered.flatMap(([,buttons])=>buttons).join('')+'</div></div>';
  if(!ordered.length)return '';
  const selectedGroup=selected.length?(Kit?Kit.batteryGroup(selected[0].row,f.brand):'Batteries'):null;
  if(!groups.has(s.batterySeries))s.batterySeries=groups.has(selectedGroup)?selectedGroup:ordered[0][0];
  const series=ordered.length>1||ordered[0][0]!=='Batteries';
  const label=group=>group==='AP / AR Series'?'AP Series':group==='PRO AP Series'?'Pro AP Series':group==='CORE Series'?'Core Series':group;
  return '<div class="pp-energy-row">'+(series?'<div class="pp-series-tabs" role="group" aria-label="Battery series">'+ordered.map(([group])=>'<button type="button" data-pp-series="'+esc(group)+'" aria-pressed="'+(group===s.batterySeries)+'">'+esc(label(group))+'</button>').join('')+'</div>':'<strong class="pp-energy-heading">Batteries</strong>')+'<div role="group" aria-label="Battery models">'+groups.get(s.batterySeries).join('')+'</div></div>';

 }
 function inventory(c,f,v,kind){return '<div class="market-price-inventory">'+c.inventoryMarkup(f,v,kind)+'</div>';}
 function inclusion(f,c){
  if(!/battery/i.test(f.power))return '';
  const m=model(f,c);let parts=[];
  if(m){const s=state(f,m,c);parts=s.choice==='tool'?[]:configured(m,s,c).parts;}
  else {
   // Fixed stock and kit-only cards use their exact published package contents.
   const source=c.DATA.componentSources?.[key(f.brand)]||(key(f.brand)==='STIHL'?{packages:c.DATA.packages||[]}:null),selected=c.selectedPriceVariant(f);
   const row=source?.packages?.find(r=>(!clean(r.Active)||yes(r.Active))&&key(r.ParentSKU)===key(selected?.sku));
   if(row){for(const type of ['Battery','Charger'])for(const field of Object.keys(row).filter(h=>new RegExp('^'+type+'SKU\\d+$','i').test(h))){if(clean(row[field]))parts.push({type:type.toLowerCase(),qty:qty(row[type+'Qty'+field.match(/\d+$/)[0]])});}}
   else if(/kit|package/i.test(selected?.type))return '<small class="pp-package-contents pp-inclusion">See product details for battery and charger contents</small>';
  }
  const battery=parts.filter(p=>p.type==='battery').reduce((n,p)=>n+p.qty,0),charger=parts.filter(p=>p.type==='charger').reduce((n,p)=>n+p.qty,0);
  const included=[battery?battery+' '+(battery===1?'battery':'batteries'):'',charger?charger+' '+(charger===1?'charger':'chargers'):''].filter(Boolean);
  if(parts.some(p=>!['battery','charger'].includes(p.type)))included.push('Required items included');
  const missing=!battery&&!charger?'Batteries and chargers sold separately':!battery?'Batteries sold separately':!charger?'Charger sold separately':'';
  return '<small class="pp-package-contents pp-inclusion">'+esc((included.length?'Includes: '+included.join(' · '):'')+(included.length&&missing?' · ':'')+missing)+'</small>';
 }
 function sawPickers(f,m,s){
  const field=(label,id,entries,placeholder=true)=>{
   const choices=entries.map(option=>'<option value="'+esc(option.value)+'"'+(option.selected?' selected':'')+
    (option.disabled?' disabled':'')+'>'+esc(option.label)+'</option>').join('');
   return '<label><strong>'+label+'</strong><select aria-label="'+label+'" data-pp-picker="'+id+'"'+(!entries.length?' disabled':'')+'>'+
    (placeholder?'<option value="">Select</option>':'')+choices+'</select></label>';
  };
  const energy=(type,includePro=false)=>{
   const battery=type==='Battery',selected=s[type.toLowerCase()];
   return m[type.toLowerCase()+'Options'].flatMap((parts,i)=>{
    if(parts.length!==1||parts[0].qty!==1)return [];
    const group=battery?Kit?.batteryGroup(parts[0].row,f.brand):'Chargers';
    if(battery&&(group==='PRO AP Series')!==includePro)return [];
    return [{value:i,label:componentLabel(parts,type,group),selected:signature(parts)===signature(selected),
     disabled:!battery&&!compatibleCharger(parts,s.battery)}];
   });
  };
  const bars=m.bars.map(([size,variant])=>({value:variant.sku,label:size+'″',selected:variant.sku===m.tool.sku}));
  return '<div class="pp-saw-pickers">'+field('AP Series','ap',energy('Battery'))+
   field('AllPro','allpro',energy('Battery',true))+field('Chargers','charger',energy('Charger'))+
   field('Bar Size','bar',bars,false)+'</div>';
 }
 function render(f,c){
  contexts.set(f.key,{f,c});const m=model(f,c);if(!m)return null;
  const initial=!states.has(stateKey(f,c)),s=state(f,m,c),pkg=configured(m,s,c);
  if(initial&&s.choice==='package')c.selectPackageVariant(f,pkg.variant);
  return '<div class="pp-box'+(s.choice==='tool'?' pp-selected':'')+'" data-pp-box="tool">'+
   '<button class="pp-price-select" type="button" data-pp-select="tool" aria-pressed="'+(s.choice==='tool')+'"><span>'+esc(clean(f.brand)?clean(f.brand)+' Base Price:':'Base Price:')+'</span>'+prices(m.tool.msrp,m.tool.price)+'</button></div>'+
   '<div class="pp-box pp-package'+(s.choice==='package'?' pp-selected':'')+'" data-pp-box="package">'+
   '<button class="pp-price-select pp-package-total" type="button" data-pp-select="package" aria-pressed="'+(s.choice==='package')+'"><span>'+(c.dealerOffer?'Package MSRP:':'Package Price:')+'</span>'+prices(c.dealerOffer?pkg.price:pkg.regular,pkg.price)+'</button>'+
   (m.bars.length?sawPickers(f,m,s):row(f,m,s,'Battery')+row(f,m,s,'Charger')+inclusion(f,c))+
   (pkg.error?'<small class="pp-package-contents">'+esc(pkg.error)+'</small>':'')+'</div>';
 }
 function popup(message,opener){
  document.querySelector('.pp-dialog')?.remove();const dialog=document.createElement('dialog');dialog.className='pp-dialog';dialog.setAttribute('aria-label','Choose your purchase option');
  const p=document.createElement('p');p.textContent=message;const close=document.createElement('button');close.type='button';close.textContent='OK';close.onclick=()=>dialog.close();dialog.append(p,close);document.body.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();opener?.focus();},{once:true});dialog.showModal();
 }
 function apply(f,m,s,c){const v=s.choice==='tool'?m.tool:configured(m,s,c).variant;c.selectPackageVariant(f,v);c.refreshSelectedCard(f);}
 function cartRows(f,c,m,s){
  const selected=c.selectedPriceVariant(f),stock=c.selectedStock(f),q=c.selectedPriceQuantity(f);
  const config=m&&s.choice==='package'?configured(m,s,c):null,v=m?(s.choice==='tool'?m.tool:config.variant):selected;
  if(!(v.price>0))throw Error('Pricing is not available for this selection.');
  const components=config?(config.kit?config.extras||[]:config.parts):[];
  const identity=JSON.stringify([key(f.brand),key(v.sku),stock?.selectionId||'',signature(components)]);
  const packageId=key(f.brand)+':'+clean(v.sku)+':card:'+encodeURIComponent(identity);
  const make=(row,type,quantity,price)=>{
   const assemblyOption=clean(row.AssemblyOption).toUpperCase(),assemblyAmount=number(row.AssemblyAmount);
   const setupSelected=assemblyOption==='F'||(assemblyOption==='T'&&assemblyAmount>0);
   return {brandId:key(f.brand),type,sku:clean(row.SKU),quantity,productName:clean(row.Description||row.Model||row.SKU),description:'',itemPrice:price,shipping:null,packageId,equipmentSku:clean(v.sku),inventoryId:type==='tool'?stock?.selectionId||'':'',quoteStockChoice:type==='tool'&&stock?'stock':'orderable',assemblyOption,assemblyAmount,setupSelected,setupAmount:setupSelected?assemblyAmount:0,cardConfiguration:true};
  };
  const tool=m&&config&&!config.kit?m.tool:v;
  const toolType=/^batteries$/i.test(f.category)?'battery':/^chargers$/i.test(f.category)?'charger':/^attachments?$/i.test(f.category)?'attachment':/^accessories$/i.test(f.category)?'accessory':/^parts$/i.test(f.category)?'part':'tool';
  const toolRow=make({...tool.marketplaceRow,SKU:tool.sku,Description:tool.description},toolType,q,config?.kit?config.parentPrice:tool.price);
  if(config?.kit&&Kit){try{toolRow.kitComponents=Kit.breakdown({parent:{SKU:tool.sku},tool:{...m.tool.marketplaceRow,SKU:m.tool.sku,Description:m.tool.description},parts:config.included},config.parentPrice,q,{price:c.currentPrice,toolPrice:m.tool.price});}catch(error){toolRow.kitBreakdownIssue=error.message;}}
  if(config)toolRow.description=config.parts.map(p=>optionName([p],p.type==='battery'?'Battery':'Charger')).join(' · ');
  const rows=[toolRow,...components.map(p=>({...make(p.row,p.type,p.qty*q,c.currentPrice(p.row)),packageComponent:true,perToolQuantity:p.qty}))];
  if(rows.some(r=>!Number.isInteger(r.quantity)||r.quantity<1||r.quantity>99))throw Error('Please reduce the quantity before adding this package.');
  return rows;
 }
 function add(f,c,m,s,opener,increment=true){
  if(m&&!s.choice){popup('No option selected. Please select the manufacturer Base Price or Package Price to continue.',opener);return false;}
  try{
   const rows=cartRows(f,c,m,s),saved=JSON.parse(localStorage.getItem('wepCart')||'[]');if(!Array.isArray(saved))throw Error('Your cart could not be read.');
   for(const row of rows){const old=saved.find(x=>x.packageId===row.packageId&&x.type===row.type&&key(x.sku)===key(row.sku));if(old){if(!increment)continue;if(Number(old.quantity)+row.quantity>99)throw Error('Your cart already contains the maximum quantity for this configuration.');old.quantity=Number(old.quantity)+row.quantity;}else saved.push(row);}
   localStorage.setItem('wepCart',JSON.stringify(saved));c.updateCartFloat();window.dispatchEvent(new CustomEvent('wep:cart-updated'));
   const status=document.querySelector('.market-card[data-key="'+CSS.escape(f.key)+'"] .pp-cart-status');if(status)status.textContent='Added to Cart ✓';
   c.track('marketplace_add_to_cart',{sku:rows[0].sku,model:f.model,quantity:rows[0].quantity});return true;
  }catch(error){popup(error.message||'This selection could not be added. Please try again.',opener);return false;}
 }
 function selectedInventoryItems(f,c,m,s){
  const selected=c.selectedPriceVariant(f),tool=m?m.tool:selected;
  let parts=m?(s.choice==='tool'?[]:configured(m,s,c).parts):[];
  if(!m){
   const source=c.DATA.componentSources?.[key(f.brand)],pkg=source?.packages?.find(r=>(!clean(r.Active)||yes(r.Active))&&key(r.ParentSKU)===key(selected.sku));
   if(pkg)for(const type of ['Battery','Charger'])parts.push(...(packageParts(pkg,type,source[type==='Battery'?'batteries':'chargers']||[])||[]).map(p=>({...p,type:type.toLowerCase()})));
  }
  return [{row:{...tool.marketplaceRow,SKU:tool.sku,Description:tool.description,Model:tool.model||f.model},qty:1,type:f.category==='Batteries'?'battery':f.category==='Chargers'?'charger':'tool'},...parts.filter(p=>['battery','charger'].includes(p.type))];
 }
 function showInventory(f,c,items,opener){
  document.querySelector('.pp-inventory-dialog')?.remove();
  const columns=items.map(p=>({...p,name:clean(p.row.BatteryID||p.row.ChargerID||p.row.Model||p.row.Description||p.row.SKU)}));
  const first=columns[0],locations=first?c.inventoryStatus(f,{sku:first.row.SKU,marketplaceRow:first.row}).locations||[]:[];
  const heading=columns.map(p=>p.name+(p.qty>1?' × '+p.qty:'')).join(' — ');
  const stocked=number(first?.row.QtyDanbury)>0||number(first?.row.QtyNewMilford)>0;
  const requested=clean(opener?.dataset?.stockLabel),title=['Stocked','Check Availability'].includes(requested)?requested:stocked?'Stocked':'Check Availability';
  const explanation=title==='Stocked'?'Confirm before visiting.':'Confirm availability and lead time.';
  const dialog=document.createElement('dialog');dialog.className='pp-dialog pp-inventory-dialog pp-selected-inventory';dialog.setAttribute('aria-label','Selected tool, battery and charger stock');
  dialog.innerHTML='<h2>'+esc(title)+'</h2><p class="pp-stock-description">'+esc(explanation)+'</p><p class="pp-stock-selection">'+esc(heading)+'</p><div class="pp-stock-locations">'+locations.map(l=>{
   const body='Please confirm availability at '+l.name+' for '+(clean(f.brand)?clean(f.brand)+' equipment:':'the following selection:')+'\n'+columns.map(p=>(p.type==='tool'?'Tool':p.type==='battery'?'Battery':'Charger')+': '+p.name+' (SKU: '+p.row.SKU+'), quantity '+p.qty).join('\n');
   const phone=clean(l.phone).replace(/[^0-9+]/g,''),email=clean(l.email);
   const text=phone?'<a aria-label="Text '+esc(l.name)+' to confirm" href="sms:'+esc(phone)+((typeof navigator!=='undefined'&&/iPad|iPhone|iPod/i.test(navigator.userAgent))?'&':'?')+'body='+esc(encodeURIComponent(body))+'">Text to Confirm</a>':'';
   const mail=/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)?'<a aria-label="Email '+esc(l.name)+' to confirm" href="mailto:'+esc(email)+'?subject='+esc(encodeURIComponent('Stock confirmation — '+heading+' — '+l.name))+'&amp;body='+esc(encodeURIComponent(body))+'">Email to Confirm</a>':'';
   return '<div class="pp-stock-location"><strong>'+esc(l.name)+'</strong><div class="pp-stock-actions">'+text+mail+(!text&&!mail?'<span>Contact store to confirm</span>':'')+'</div></div>';
  }).join('')+'</div><button type="button">Close</button>';
  document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{dialog.remove();opener?.focus();},{once:true});dialog.showModal();return true;
 }
 function handlePicker(event){
  const picker=event.target.closest?.('[data-pp-picker]');
  const host=picker?.closest('.wep-restored-card'),entry=host&&contexts.get(host.dataset.key);
  if(!entry)return;
  const {f,c}=entry,m=model(f,c);
  if(!m?.bars.length)return;
  const s=state(f,m,c),kind=picker.dataset.ppPicker;
  let next=m;
  if(kind==='bar'){
   next=model(f,c,picker.value);
   if(!next||next.tool.sku===m.tool.sku)return;
   const retain=(selected,choices,fallback)=>selected.length?(choices.find(parts=>signature(parts)===signature(selected))||fallback):[];
   s.barSku=next.tool.sku;
   s.battery=retain(s.battery,next.batteryOptions,next.defaultBattery);
   s.charger=retain(s.charger,next.chargerOptions,next.defaultCharger);
   if(!compatibleCharger(s.charger,s.battery))s.charger=compatibleCharger(next.defaultCharger,s.battery)?next.defaultCharger:[];
  }else{
   const field=kind==='charger'?'charger':'battery';
   const parts=picker.value===''?[]:m[field+'Options'][Number(picker.value)];
   if(!parts||parts.length>1||parts.some(part=>part.qty!==1)||(field==='charger'&&!compatibleCharger(parts,s.battery)))return;
   s[field]=parts;
   if(field==='battery'&&!compatibleCharger(s.charger,s.battery))s.charger=[];
   s.choice='package';
  }
  apply(f,next,s,c);
  document.querySelector('.market-card[data-key="'+CSS.escape(f.key)+'"] [data-pp-picker="'+CSS.escape(kind)+'"]')?.focus({preventScroll:true});
 }
 function handle(event){
  const host=event.target.closest('.wep-restored-card'),entry=host&&contexts.get(host.dataset.key);if(!entry)return false;
  const {f,c}=entry,m=model(f,c),s=m&&state(f,m,c),component=event.target.closest('[data-pp-component]');
  const series=event.target.closest('[data-pp-series]');
  if(series&&m){s.batterySeries=series.dataset.ppSeries;c.refreshSelectedCard(f);return true;}
  let select=event.target.closest('[data-pp-select]');const box=event.target.closest('[data-pp-box]');
  if(!select&&box&&!event.target.closest('button,a,select,label,.market-inventory-wrap'))select={dataset:{ppSelect:box.dataset.ppBox}};
  if(component&&m){const field=component.dataset.ppComponent,parts=m[field+'Options'][Number(component.dataset.ppIndex)];if(!parts||component.disabled)return true;const same=parts.map(p=>key(p.row.SKU)).sort().join('|')===s[field].map(p=>key(p.row.SKU)).sort().join('|');s[field]=same?[]:parts;if(!same){const kit=m.packages.find(p=>p[field].length&&p[field].every(x=>parts.some(y=>key(y.row.SKU)===key(x.row.SKU)))&&(field==='battery'?signature(p.charger)===signature(s.charger):signature(p.battery)===signature(s.battery)));if(kit){s.battery=kit.battery;s.charger=kit.charger;}}if(field==='battery'&&!compatibleCharger(s.charger,s.battery))s.charger=[];s.choice='package';apply(f,m,s,c);document.querySelector('.market-card[data-key="'+CSS.escape(f.key)+'"] [data-pp-component="'+field+'"][data-pp-index="'+component.dataset.ppIndex+'"]')?.focus({preventScroll:true});return true;}
  if(select&&m){s.choice=s.choice===select.dataset.ppSelect?null:select.dataset.ppSelect;apply(f,m,s,c);return true;}
  const check=event.target.closest('[data-pp-inventory]');if(check)return showInventory(f,c,selectedInventoryItems(f,c,m,s),check);
  const addButton=event.target.closest('[data-pp-add]');if(addButton){add(f,c,m,s,addButton);return true;}
  const build=event.target.closest('[data-pp-build]');if(build&&m){event.preventDefault();if(add(f,c,m,s,build,false)){const target=new URL('checkout.html'+(new URLSearchParams(location.search).get('api')==='local'?'?api=local':''),document.baseURI||location.href).href;location.assign(window.WEPCartHandoff?.url(target)||target);}return true;}
  return false;
 }
 function actions(f,c,buildHref){
  contexts.set(f.key,{f,c});
  if(c.dealerOffer)return '<a class="pp-add-cart" aria-label="Open Build &amp; Buy to add this Dealer Special" href="'+esc(buildHref)+'"><span aria-hidden="true">🛒</span> Add</a>';
  return '<button class="pp-add-cart" type="button" data-pp-add title="Add selected tool or package to cart" aria-label="Add selected tool or package to cart"><span aria-hidden="true">🛒</span> Add</button>';}
 function tool(f,c){const m=model(f,c);return m?.bars.length?{...m.tool,chainsawBarTrial:true}:m?.tool||c.selectedPriceVariant(f);}
 function buildUrl(f,c){
  const url=new URL(c.paymentSelectionUrl(f));url.pathname=url.pathname.replace(/payment-options(?:\.html)?\/?$/,'product-options.html');url.hash='';
  url.searchParams.set('cardOptions','[]');
  const m=model(f,c);if(m){const s=state(f,m,c),pkg=s.choice==='tool'?null:configured(m,s,c),v=pkg?.variant||m.tool;
   url.searchParams.set('sku',v.sku);url.searchParams.delete('package');
   url.searchParams.set('cardOptions',JSON.stringify((pkg?(pkg.kit?pkg.extras||[]:pkg.parts):[]).map(p=>({type:p.type,sku:clean(p.row.SKU),quantity:p.qty}))));
  }
  return url.href;
 }
 function warranty(row){
  const residential=clean(row.WarrantyResidentialUse||row.WarrantyResidential),commercial=clean(row.WarrantyCommercialUse||row.WarrantyCommercial),general=clean(row.Warranty||row.WarrantyText);
  const text=[residential&&(residential+(/residential/i.test(residential)?'':' · Residential')),commercial&&(commercial+(/commercial|professional/i.test(commercial)?'':' · Commercial'))].filter(Boolean).join(' | ')||general;if(!text)return '';
  let url='';try{const parsed=new URL(clean(row.WarrantyURL||row.WarrantyStatementURL||row.ManufacturerWarrantyURL));if(['http:','https:'].includes(parsed.protocol))url=parsed.href;}catch{}
  return '<div class="market-card-warranty">'+(url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">':'<span>')+esc(text)+(url?'</a>':'</span>')+'</div>';
 }
 window.WestEndPackagePricing={showInventory,selectedInventoryItems,inclusion,render,actions,handle,warranty,tool,buildUrl};
 if(typeof document!=='undefined')document.addEventListener?.('change',handlePicker);
})();

