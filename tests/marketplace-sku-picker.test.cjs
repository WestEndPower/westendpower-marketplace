const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');

const window={};
vm.runInNewContext(readFileSync('universal/marketplace-card.js','utf8'),{window});
const {skuOptionGroups}=window.WestEndMarketplaceCard;

test('qualifying distinct SKUs share a model card even when their option labels repeat',()=>{
 const first={BrandID:'HONDA',Category:'Snow Blowers',SubCategory:'Two Stage',PowerType:'Gas',Model:'HSS724AWD',SKU:'667540',ProductType:'Unit (49-State)'};
 const second={...first,SKU:'660780',ProductType:'Unit (50-State)'};
 const third={...second,SKU:'667440'};
 const plain={...first,SKU:'667541',ProductType:'Unit'};
 const empty={...first,SKU:'667542',ProductType:'Unit ( )'};
 const anotherBrand={...first,BrandID:'OTHER'};
 const anotherModel={...first,Model:'HSS928AWD'};
 const groups=skuOptionGroups([first,second,third,plain,empty,anotherBrand,anotherModel]);
 assert.equal(groups.size,3);
 assert.equal(groups.get(first),groups.get(second));
 assert.equal(groups.get(second),groups.get(third));
 assert.equal(skuOptionGroups([first,{...first}]).size,0);
 assert.equal(skuOptionGroups([first,plain]).size,0);
});
