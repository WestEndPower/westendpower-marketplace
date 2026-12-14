'use strict';
const fs=require('node:fs'),path=require('node:path');
const imageName=/^[A-Za-z0-9_. -]+\.(?:jpe?g|png|webp|gif|svg)$/i;
function prepareImages(rows,sourceFile,root){
 const sourceRoot=path.dirname(path.dirname(sourceFile)),folder=path.join(sourceRoot,'images','products');
 const names=fs.existsSync(folder)?fs.readdirSync(folder).filter(name=>imageName.test(name)):[],jobs=new Map();
 for(const row of rows){
  let image=String(row.ImageURL||'').trim().replace(/\\/g,'/');
  if(/^(?:https?:)?\/\//i.test(image))continue;
  image=image.replace(/^\.\//,'').replace(/^brands\/toro\//i,'');
  if(!image){
   const sku=String(row.SKU||'').trim().toUpperCase();
   const matches=names.filter(name=>path.parse(name).name.toUpperCase()===sku);
   if(matches.length>1)throw Error('Choose one image or specify ImageURL for Toro SKU '+sku);
   if(!matches.length)continue;
   image='images/products/'+matches[0];
  }
  const filename=image.replace(/^images\/products\//i,'');
  if(!/^images\/products\//i.test(image)||!imageName.test(filename))throw Error('Unsupported Toro option image path: '+image);
  const matches=names.filter(name=>name.toLowerCase()===filename.toLowerCase());
  if(matches.length>1)throw Error('Ambiguous Toro image capitalization: '+image);
  image='images/products/'+(matches[0]||filename);
  const source=path.join(sourceRoot,image),relativeTarget='brands/toro/'+image,target=path.join(root,relativeTarget);
  row.ImageURL=relativeTarget;
  if(!fs.existsSync(source)){if(fs.existsSync(target))continue;throw Error('Toro option image missing: '+source);}
  if(!fs.statSync(source).isFile())throw Error('Toro option image is not a file: '+source);
  const after=fs.readFileSync(source);if(!after.length)throw Error('Toro option image is empty: '+source);
  jobs.set(relativeTarget,{name:image,target,before:fs.existsSync(target)?fs.readFileSync(target):null,after,image:true,backupPath:image,rows:1});
 }
 return [...jobs.values()];
}
function prepareProductImages(rows,sourceFile,root){
 const sourceFolder=path.join(path.dirname(path.dirname(sourceFile)),'images','products');
 const targetFolder=path.join(root,'brands','toro','images','products');
 const names=folder=>fs.existsSync(folder)?fs.readdirSync(folder,{withFileTypes:true}).filter(entry=>entry.isFile()&&imageName.test(entry.name)).map(entry=>entry.name):[];
 const sourceNames=names(sourceFolder),targetNames=names(targetFolder);
 const actualName=(files,name)=>files.find(file=>file===name)||files.find(file=>file.toLowerCase()===name.toLowerCase());
 const normalized=value=>String(value||'').trim().replace(/\s+/g,'').toUpperCase();
 const namesFor=value=>[...new Map([...sourceNames,...targetNames]
  .filter(file=>normalized(path.parse(file).name)===normalized(value))
  .map(file=>[file.toLowerCase(),file])).values()];
 const jobs=new Map(),unresolved=[];
 for(const row of rows){
  const link=String(row.ImageURL||'').trim().replace(/\\/g,'/');
  const local=link.replace(/^\.\//,'').replace(/^brands\/toro\//i,'');
  let filename;
  if(local){
   if(!/^images\/products\//i.test(local))continue;
   filename=local.replace(/^images\/products\//i,'');
   if(!imageName.test(filename))continue;
  }else{
   const skuMatches=namesFor(row.SKU);
   const matches=skuMatches.length?skuMatches:namesFor(row.Model);
   if(matches.length!==1){
    if(matches.length>1)unresolved.push(row.SKU+' (multiple image matches)');
    continue;
   }
   [filename]=matches;
  }
  const sourceName=actualName(sourceNames,filename);
  const existingName=actualName(targetNames,filename);
  const targetName=existingName||sourceName;
  if(!targetName){unresolved.push(row.SKU+' ('+filename+')');continue;}
  const relative='images/products/'+targetName;
  if(!sourceName){if(local!==relative)row.ImageURL=relative;continue;}
  const target=path.join(targetFolder,targetName);
  const before=existingName?fs.readFileSync(target):null;
  const after=fs.readFileSync(path.join(sourceFolder,sourceName));
  if(!after.length){unresolved.push(row.SKU+' (empty image)');continue;}
  if(local!==relative)row.ImageURL=relative;
  if(before?.equals(after))continue;
  jobs.set(target,{name:relative,target,before,after,image:true,backupPath:relative,rows:1});
 }
 if(unresolved.length)console.warn('Toro product images need attention: '+unresolved.join(', '));
 return [...jobs.values()];
}
module.exports={prepareImages,prepareProductImages};
