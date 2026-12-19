'use strict';
// Data-only packs are never evaluated as JavaScript and never load remote assets.
globalThis.CardLibrary=(()=>{
 const norm=s=>String(s).trim().toLowerCase().replace(/[‘’]/g,"'").replace(/\s+/g,' ');
 const packs=new Map(),byId=new Map(),byName=new Map(),runtimeArt=new Map();let entries=[];
 const text=(value,label,max=50000)=>{if(typeof value!=='string'||value.length>max)throw Error(`Invalid ${label}.`);return value;};
 const sourceURL=value=>{if(!value)return '';try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}};
 function validatePack(input){
  if(!input||input.schemaVersion!==1||typeof input.id!=='string'||!/^[a-z0-9][a-z0-9._-]{0,80}$/i.test(input.id)||!Array.isArray(input.cards)||input.cards.length>25000)throw Error('Expected a schemaVersion 1 card-library JSON file with an id and cards array.');
  if(input.language&&input.language!=='en')throw Error('This library expects English (en) card packs.');
  const ids=new Set();
  const cards=input.cards.map(c=>{
   if(!c||typeof c.id!=='string'||!c.id.trim()||c.id.length>100||ids.has(c.id))throw Error('Card ids must be unique, nonempty strings.');ids.add(c.id);
   const officialName=text(c.officialName||c.name,'card name',300),cardType=text(c.cardType,'card type',150),token=!!c.token||/Token/i.test(cardType);
   const name=text(c.name||officialName,'display name',320),rules=text(c.text??'','rules text');
   const aliases=c.aliases||[],printings=c.printings||[];
   if(!Array.isArray(aliases)||aliases.length>100||aliases.some(s=>typeof s!=='string'||s.length>320)||!Array.isArray(printings)||printings.length>1000||printings.some(s=>typeof s!=='string'||s.length>100))throw Error('Invalid aliases or printing ids.');
   const stats={};for(const k of ['cost','attack','defense']){if(c[k]!==undefined&&!['string','number'].includes(typeof c[k]))throw Error('Invalid printed stats.');stats[k]=String(c[k]??'-').slice(0,30);}
   const home=token?'token':/Evolved|Advanced/i.test(cardType)?'evolve':'deck';
   if(c.faces!==undefined&&(!Array.isArray(c.faces)||c.faces.length>8))throw Error('Invalid alternate faces.');
   const faces=(c.faces||[]).map(f=>{if(!f||typeof f!=='object')throw Error('Invalid alternate face.');const stats={};for(const key of ['cost','attack','defense']){if(f[key]!==undefined&&!['string','number'].includes(typeof f[key]))throw Error('Invalid alternate-face stats.');stats[key]=String(f[key]??c[key]??'-').slice(0,30);}return {name:text(f.name,'alternate-face name',320),text:text(f.text||'No printed abilities.','alternate-face text'),trait:text(f.trait||c.trait||'','alternate-face trait',400),cardType:text(f.cardType||cardType,'alternate-face type',150),...stats};});
   return {id:c.id,name,officialName,cardType,class:text(c.class||'','class',150),trait:text(c.trait||'','trait',400),universe:text(c.universe||'','universe',300),...stats,text:rules||'No printed abilities.',faces,image:'',number:text(c.number||c.id,'printing number',100),source:sourceURL(c.source),dataOrigin:typeof c.dataOrigin==='string'?c.dataOrigin:'Imported library pack',home,token,aliases,printings,releaseDate:typeof c.releaseDate==='string'?c.releaseDate:'',formats:Array.isArray(c.formats)?c.formats.filter(s=>typeof s==='string'):['Standard']};
  });
  return {schemaVersion:1,id:input.id,name:text(input.name||input.id,'pack name',200),version:text(String(input.version||'undated'),'pack version',100),installedAt:Date.now(),language:'en',source:sourceURL(input.source),coverage:input.coverage&&typeof input.coverage==='object'?{printingCount:Number(input.coverage.printingCount)||0,entryCount:cards.length,expectedStandardPrintings:Number(input.coverage.expectedStandardPrintings)||0,verifiedStandardPrintings:Number(input.coverage.verifiedStandardPrintings)||0,standardCoverageVerified:input.coverage.standardCoverageVerified===true,scope:typeof input.coverage.scope==='string'?input.coverage.scope:''}:undefined,cards};
 }
 function rebuild(){
  byId.clear();byName.clear();const merged=new Map();for(const pack of packs.values())for(const c of pack.cards)merged.set(c.id,c);
  entries=[...merged.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.class.localeCompare(b.class));
  for(const c of entries){
   for(const id of [c.id,...c.printings])byId.set(norm(id),c);
   const suffix=c.home==='evolve'?/Advanced/i.test(c.cardType)?' (Advanced)':' (Evolved)':'';
   for(const name of new Set([c.name,c.officialName,c.officialName+suffix,...c.aliases])){const key=norm(name),list=byName.get(key)||[];if(!list.includes(c))list.push(c);byName.set(key,list);}
  }
 }
 function putPack(input){const p=validatePack(input);for(const c of input.cards){const url=sourceURL(c.image||c.artUrl||c.imgUrl);if(url)for(const id of [c.id,...(c.printings||[])])runtimeArt.set(norm(id),url);}packs.delete(p.id);packs.set(p.id,p);rebuild();return p;}
 function find(card){
  if(card.refId&&byId.has(norm(card.refId)))return byId.get(norm(card.refId));
  const id=byId.get(norm(card.name));if(id)return id;
  let options=byName.get(norm(card.name))||[];if(!options.length)return null;
  if(card.home){const inZone=options.filter(c=>c.home===card.home);if(inZone.length)options=inZone;}
  return options.find(c=>c.home!=='evolve')||options[0];
 }
 function category(c){const type=c.cardType||'';if(c.token||/Token/.test(type))return 'Token';if(/Evolved|Advanced/i.test(type))return 'Evolved / Advanced';if(/Follower/i.test(type))return 'Follower';if(/Spell/i.test(type))return 'Spell';if(/Amulet/i.test(type))return 'Amulet';if(/Equipment/i.test(type))return 'Equipment';if(/Crest/i.test(type))return 'Crest';if(/Leader/i.test(type))return 'Leader';if(/Point/i.test(type))return 'Points';return 'Other';}
 function search(query='',kind='',className=''){const q=norm(query);return entries.filter(c=>(!kind||(kind==='Token'?c.token:kind==='Evolved / Advanced'?/Evolved|Advanced/i.test(c.cardType):c.cardType.startsWith(kind)))&&(!className||c.class===className)&&norm([c.name,c.officialName,c.id,...c.printings,c.trait,c.class,c.text,...c.faces.map(f=>f.name+' '+f.text)].join(' ')).includes(q));}
 function openDB(){return new Promise((resolve,reject)=>{const request=indexedDB.open('card-table-library',1);request.onupgradeneeded=()=>request.result.createObjectStore('packs',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
 async function savePack(pack){
  try{
   pack=validatePack(pack);
   if(globalThis.indexedDB){const db=await openDB();try{await new Promise((resolve,reject)=>{const tx=db.transaction('packs','readwrite');tx.objectStore('packs').put(pack);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
   else{const saved=JSON.parse(localStorage.getItem('card-table-packs')||'[]');localStorage.setItem('card-table-packs',JSON.stringify([...saved.filter(p=>p.id!==pack.id),pack]));}
   return true;
  }catch(error){console.warn('Library update is available for this session only',error);return false;}
 }
 async function restore(){
  try{
   let stored;
   if(globalThis.indexedDB){const db=await openDB();try{stored=await new Promise((resolve,reject)=>{const request=db.transaction('packs','readonly').objectStore('packs').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}finally{db.close();}}
   else stored=JSON.parse(localStorage.getItem('card-table-packs')||'[]');
   for(const pack of (stored||[]).sort((a,b)=>(a.installedAt||0)-(b.installedAt||0)))try{putPack(pack);}catch(error){console.warn('Skipped invalid saved library pack',error);}
  }catch(error){console.warn('Library updates could not be restored',error);}
 }
 function exportPack(){return {schemaVersion:1,id:'offline-library',name:'Offline card library',version:new Date().toISOString().slice(0,10),cards:entries};}
 const initial=globalThis.CARD_TABLE_STANDARD;
 if(initial)putPack(initial);
 else if(globalThis.EVOLVE_CATALOG)putPack({schemaVersion:1,id:'sample-reference',name:'Sample references',version:'2026-12-13',cards:Object.entries(globalThis.EVOLVE_CATALOG.cards).map(([name,c])=>({...c,id:c.number,name}))});
 function artFor(card){const ref=find(card);for(const id of [card.refId,ref?.id,...(ref?.printings||[])].filter(Boolean)){const url=runtimeArt.get(norm(id));if(url)return url;}return '';}
 return {validatePack,putPack,savePack,find,artFor,category,search,exportPack,get cards(){return entries;},get packs(){return [...packs.values()];},get printingCount(){return byId.size;},ready:restore()};
})();
