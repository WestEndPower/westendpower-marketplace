(function(root){
 'use strict';
 const clean=v=>String(v??'').trim(),key=v=>clean(v).toUpperCase().replace(/[^A-Z0-9]/g,''),id=item=>item.type+':'+clean(item.sku||item.row.SKU).toUpperCase();
 function genericSlots(fields,prefix=''){
  const pattern=new RegExp('^'+prefix+'RECSKU([1-9]\\d*)$');
  return [...fields].flatMap(([field,sku])=>{
   const match=field.match(pattern);if(!match||!sku)return [];
   const n=match[1];
   return [{sku,quantity:Number(fields.get(prefix+'RECSKU'+n+'QTY')||fields.get(prefix+'RECQTY'+n)||1),slot:Number(n)}];
  });
 }
 function slots(row,product){
  const prefix=key(product.SKU),model=key(product.Model);
  const fields=new Map(Object.entries(row).map(([field,value])=>[key(field),clean(value)]));
  const rules=new Map(genericSlots(fields).map(rule=>[rule.slot,rule]));
  if(model)for(const rule of genericSlots(fields,'GROUP'+model))rules.set(rule.slot,rule);
  if(prefix){
   const pattern=new RegExp('^'+prefix+'REC([1-9]\\d*)$');
   for(const [field,sku] of fields){
    const match=field.match(pattern);if(!match||!sku)continue;
    const n=match[1];
    rules.set(Number(n),{sku,quantity:Number(fields.get(prefix+'RECQTY'+n)||fields.get(prefix+'RECQTYT'+n)||1),slot:Number(n)});
   }
  }
  return [...rules.values()].sort((a,b)=>a.slot-b.slot);
 }
 function packageSlots(rows,product){
  const matching=(rows||[]).filter(row=>key(row.ParentSKU)===key(product.SKU)&&(!clean(row.Active)||/^(T|TRUE|YES|Y|1|X)$/i.test(clean(row.Active))));
  if(matching.length!==1)return [];
  const fields=new Map(Object.entries(matching[0]).map(([field,value])=>[key(field),clean(value)]));
  return genericSlots(fields).sort((a,b)=>a.slot-b.slot);
 }
 // Recommendations are optional. An unavailable recommendation never blocks its parent.
 function plan(selected,catalog,product,{required,excluded=new Set(),installed=()=>false,packageChoice}={}){
  const desired=new Map(),warnings=new Set(),roots=new Set(selected.map(id));
  function walk(item,path=[],rules=slots(item.row,product)){
   if(path.includes(id(item)))return;
   for(const rule of rules){
    const target=catalog.find(p=>key(p.row.SKU)===key(rule.sku)),quantity=item.quantity*rule.quantity;
    if(target&&installed(target.row))continue;
    if(!target||!Number.isInteger(rule.quantity)||rule.quantity<1||!Number.isInteger(quantity)||quantity<1||quantity>20){warnings.add('Some recommended items are unavailable. Contact the store for help.');continue;}
    const targetId=id(target);if(excluded.has(targetId)||path.includes(targetId)||targetId===id(item)||roots.has(targetId))continue;
    const next={...target,quantity,parent:item.parent||id(item)};let dependencies;
    try{dependencies=required?required([next]):[];}catch(_){warnings.add('Some recommended items are unavailable. Contact the store for help.');continue;}
    const previous=desired.get(targetId);if(previous&&previous.quantity>=quantity)continue;
    desired.set(targetId,next);walk(next,[...path,id(item)]);
    for(const child of dependencies)walk({...child,parent:next.parent},[...path,id(item),targetId]);
   }
  }
  if(packageChoice)walk({type:'tool',row:product,quantity:packageChoice.quantity},[],packageChoice.rules);
  for(const item of [...selected,...(required?required(selected):[])])walk(item);
  return {items:desired,warnings:[...warnings]};
 }
 function createState(storage,storageKey){
  let saved={};try{saved=JSON.parse(storage?.getItem(storageKey)||'{}')||{};}catch(_){}
  const excluded=new Set(Array.isArray(saved.excluded)?saved.excluded:[]),automatic=new Set(Array.isArray(saved.automatic)?saved.automatic:[]);
  function save(){try{storage?.setItem(storageKey,JSON.stringify({excluded:[...excluded],automatic:[...automatic]}));}catch(_){} }
  function change(itemId,checked){automatic.delete(itemId);if(checked)excluded.delete(itemId);else excluded.add(itemId);save();}
  return {excluded,automatic,change,save};
 }
 const api={slots,packageSlots,plan,createState};if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.WEPOptionRecommendations=api;
})(typeof window==='undefined'?null:window);
