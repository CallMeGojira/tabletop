'use strict';
const $=s=>document.querySelector(s), key='evolve-tabletop-v1';
const zones=['deck','hand','field','graveyard','evoGraveyard','banished','evolve','ex'];
const labels={deck:'Main deck',hand:'Hand',field:'Field',graveyard:'Cemetery',evoGraveyard:'Evo/Advanced Cemetery',banished:'Banished',evolve:'Evo/Advance deck',ex:'EX area'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
const normalizedName=name=>name.trim().toLowerCase().replace(/[‘’]/g,"'").replace(/\s+/g,' ');
const catalog=globalThis.EVOLVE_CATALOG||{cards:{}};
const cardLibrary=globalThis.CardLibrary;
const catalogByName=new Map(Object.entries(catalog.cards).map(([name,data])=>[normalizedName(name),data]));
const tokenCatalog=globalThis.EVOLVE_TOKENS||{tokens:[]};
const tokenById=new Map(tokenCatalog.tokens.map(t=>[t.id,t]));
const tokenByName=new Map(tokenCatalog.tokens.map(t=>[normalizedName(t.name),t]));
let tokenPlayer=0,selectedToken=null;
let hoverTimer=null,textTarget=null;
let evolutionTarget=null,evolutionChoice=null;
let mulliganPlayer=null,mulliganOrder=[];
let libraryChoice=null,libraryLimit=60;
let equipmentContext=null,equipmentChoice=null;
let destroyTarget=null;
let viewPlayer=0,showBothHands=false,inspectedCard=null;
let linkedArtEnabled=true;
const runtimeArtOverrides=new Map(),failedArtURLs=new Set();
globalThis.CardTableArt={fail(img){failedArtURLs.add(img.getAttribute('src'));img.remove();}};
try{const pref=JSON.parse(localStorage.getItem('card-table-view')||'{}');if([0,1].includes(pref.player))viewPlayer=pref.player;showBothHands=pref.showBoth===true;}catch{}
function isConcealed(p,z){return z==='hand'&&p!==viewPlayer&&(!showBothHands||globalThis.LAN?.active);}
function saveView(){try{localStorage.setItem('card-table-view',JSON.stringify({player:viewPlayer,showBoth:showBothHands}));}catch{}}
function cardInfo(c){const entry=cardLibrary?.find(c)||c.lanInfo,ref=tokenById.get(c.tokenRef)||(entry?.token?tokenByName.get(normalizedName(c.name))||entry:entry)||catalogByName.get(normalizedName(c.name))||tokenByName.get(normalizedName(c.name))||{};return {...ref,image:'',text:c.text||ref.text||'',customText:!!c.text};}
function typeArt(c){
 const info=cardInfo(c),kind=info.token||c.isToken?'Token':/Evolved|Advanced/i.test(info.cardType||'')||c.home==='evolve'?'Evolved / Advanced':cardLibrary?.category(info)||'Other';
 const icons={Follower:'<circle cx="50" cy="40" r="13"/><path d="M23 83c0-28 54-28 54 0Z"/>','Evolved / Advanced':'<path d="m20 36 30-23 30 23v14L50 28 20 50Z"/><circle cx="50" cy="59" r="10"/><path d="M28 91c0-23 44-23 44 0Z"/>',Token:'<circle cx="50" cy="58" r="34" fill="none" stroke="currentColor" stroke-width="3"/><path d="m50 33 6 19 19 6-19 6-6 19-6-19-19-6 19-6Z"/>',Spell:'<path d="m61 15-37 50h23l-7 36 38-51H54Z"/>',Amulet:'<circle cx="50" cy="28" r="10" fill="none" stroke="currentColor" stroke-width="4"/><path d="m50 42 27 29-27 30-27-30Z"/>',Equipment:'<path d="m50 18 30 11v29c0 23-30 41-30 41S20 81 20 58V29Z" fill="none" stroke="currentColor" stroke-width="4"/><path d="m34 76 33-43 6 5-34 43Zm-7-13 20 16-4 5-20-16Z"/>',Crest:'<path d="m50 17 32 19v40L50 95 18 76V36Z" fill="none" stroke="currentColor" stroke-width="4"/><path d="m50 36 5 14 15 1-12 9 4 15-12-9-12 9 4-15-12-9 15-1Z"/>',Leader:'<path d="m20 35 17 13 13-25 13 25 17-13-7 40H27Z"/><path d="M28 87h44" stroke="currentColor" stroke-width="5"/>',Points:'<path d="m50 22 31 35-31 35-31-35Z"/>',Other:'<path d="M25 26h50v64H25Z" fill="none" stroke="currentColor" stroke-width="4"/><path d="M36 45h28M36 58h28M36 71h20" stroke="currentColor" stroke-width="3"/>'};
 const hues={'Follower':207,'Evolved / Advanced':260,Token:185,Spell:257,Amulet:200,Equipment:211,Crest:270,Leader:207,Points:207,Other:210};
 return `<svg class="basic-art type-placeholder" viewBox="0 0 100 120" aria-hidden="true" data-placeholder-type="${esc(kind)}" style="--art-hue:${hues[kind]||210}"><g fill="currentColor" style="stroke:none">${icons[kind]||icons.Other}</g></svg>`;
}
function artURLFor(c){
 const custom=runtimeArtOverrides.get(c.id);if(custom)return custom;
 const imported=cardLibrary?.artFor(c);if(imported)return imported;
 const ref=cardLibrary?.find(c),info=cardInfo(c),links=globalThis.CARD_TABLE_ART_LINKS||{};
 for(const id of [c.tokenRef,c.refId,info.id,info.number,ref?.id,...(ref?.printings||[])].filter(Boolean)){const url=safeImage(links[String(id).toLowerCase()]||'');if(url)return url;}
 return '';
}
function artHTML(c){const url=linkedArtEnabled?artURLFor(c):'';return typeArt(c)+(url&&!failedArtURLs.has(url)?`<img class="linked-card-art" src="${esc(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="CardTableArt.fail(this)">`:'');}
function readableRules(text){return text.replace(/\[cost0?(\d+)\]/g,'[$1 PP]').replace(/\[(act|engage|fanfare|evolve|lastwords|attack|defense|quick|dragoncraft|runecraft|swordcraft)\]/g,(_,s)=>({act:'[Activate]',engage:'[Tap]',fanfare:'[Fanfare]',evolve:'[Evolve]',lastwords:'[Last Words]',attack:'[Attack]',defense:'[Defense]',quick:'[Quick]',dragoncraft:'[Dragoncraft]',runecraft:'[Runecraft]',swordcraft:'[Swordcraft]'}[s])).replace(/\{DEF\}/g,'[Defense]');}
function referenceHTML(c){const info=cardInfo(c),known=!!info.number;return `<div class="reference-note">${info.customText?'Custom rules text · saved with this game':known?'Reference · '+esc(info.number):'No bundled reference'}${known&&info.source?` · <a href="${esc(info.source)}" target="_blank" rel="noreferrer">Source ↗</a>`:''}</div>`;}
function detailsHTML(c,includeReference=true){const info=cardInfo(c),known=!!info.number;return `<div class="detail-heading"><div class="detail-art">${artHTML(c,info)}</div><div><span class="eyebrow">${esc(info.cardType||'TABLE CARD')}</span><h3>${esc(c.name)}</h3><p>${esc([info.class,info.trait].filter(Boolean).join(' · '))}</p>${known?`<div class="printed-stats"><span>Cost <b>${esc(info.cost||'—')}</b></span><span>ATK <b>${esc(info.attack||'—')}</b></span><span>DEF <b>${esc(info.defense||'—')}</b></span></div>`:''}</div></div>${gameStatsHTML(c)}<div class="full-rules">${esc(readableRules(info.text||(/^Demo (card|evolve) \d+$/.test(c.name)?'Demo placeholder. Load a real deck to view its card abilities.':'Full card text is not available for this card yet. Click the card and choose Edit card text to add it.')))}</div>${(info.faces||[]).map(face=>`<details class="alternate-face"><summary>Other face: ${esc(face.name)}</summary><p>${esc(face.cardType)} · ${esc(face.trait)} · Cost ${esc(face.cost)} · ATK ${esc(face.attack)} · DEF ${esc(face.defense)}</p><div class="full-rules">${esc(readableRules(face.text))}</div></details>`).join('')}${includeReference?referenceHTML(c):''}`;}
function hideTooltip(clearSelection=true){clearTimeout(hoverTimer);if(clearSelection)inspectedCard=null;const box=$('#card-tooltip');if(box.hidePopover)try{box.hidePopover();}catch{}box.hidden=true;}
function popupAnchor(p,id){return document.querySelector('[data-card="'+id+'"][data-p="'+p+'"]');}
function placePopup(el){
 const box=$('#card-tooltip'),host=el?.closest?.('dialog')||document.body;
 if(box.parentElement!==host){if(box.hidePopover)try{box.hidePopover();}catch{}host.appendChild(box);}
 box.hidden=false;if(box.showPopover)try{box.showPopover();}catch{}
 const r=el?.getBoundingClientRect?.()||{left:window.innerWidth/2,right:window.innerWidth/2,top:70},w=box.offsetWidth,h=box.offsetHeight;
 const right=window.innerWidth-r.right,left=r.left;
 box.style.left=Math.max(10,Math.min(right>=w+12||right>=left?r.right+12:r.left-w-12,window.innerWidth-w-10))+'px';
 box.style.top=Math.max(10,Math.min(r.top,window.innerHeight-h-10))+'px';
}
function showTooltip(el){
 clearTimeout(hoverTimer);if(inspectedCard)return;
 const p=Number(el.dataset.p),f=locate(p,el.dataset.card);
 if(!f||f.c.faceDown||isConcealed(p,f.z)){hideTooltip();return;}
 const box=$('#card-tooltip');box.innerHTML=detailsHTML(f.c);box.onclick=null;box.onchange=null;placePopup(el);
}
function inferHome(c,zone){const info=cardInfo(c);if(c.isToken||c.tokenRef||info.token)return 'token';if(/evolved|advanced/i.test(info.cardType||'')||/\((?:Evolved|Advanced)\)\s*$/i.test(c.name)||/^Demo evolve \d+$/.test(c.name))return 'evolve';if(info.home==='deck'||info.cardType)return 'deck';return c.home==='evolve'||zone==='evolve'?'evolve':'deck';}
function card(name,home){const c={id:uid(),name,image:'',rested:false,faceDown:false,damage:0,attack:0,defense:0};const ref=cardLibrary?.find({name,home});if(ref){c.refId=ref.id;if(normalizedName(name)===normalizedName(ref.id)||ref.printings?.some(id=>normalizedName(id)===normalizedName(name)))c.name=ref.name;}c.home=home||inferHome(c,'deck');return c;}
function player(i,withDemo=true){return {name:`Player ${i+1}`,life:20,pp:0,max:0,ep:0,sep:0,turnsStarted:0,hidden:false,deck:Array.from({length:withDemo?40:0},(_,n)=>card(`Demo card ${n+1}`,'deck')),evolve:Array.from({length:withDemo?10:0},(_,n)=>card(`Demo evolve ${n+1}`,'evolve')),hand:[],field:[],graveyard:[],evoGraveyard:[],banished:[],ex:[]};}
function startPlayerTurn(game,p){const pl=game.players[p],first=pl.turnsStarted===0;pl.turnsStarted=Math.min(1000000,(pl.turnsStarted||0)+1);pl.max=first?1:Math.min(10,Math.max(0,pl.max)+1);pl.pp=pl.max;pl.field.forEach(c=>c.rested=false);}
function fresh(withDemo=true){const game={version:1,active:0,turn:1,players:[player(0,withDemo),player(1,withDemo)],log:[withDemo?'Table created. Load your decks or try the demo cards.':'New game. Load a deck for each player to begin.']};startPlayerTurn(game,0);return game;}
function validate(s){
 if(!s||s.version!==1||![0,1].includes(s.active)||!Number.isInteger(s.turn)||s.turn<1||!Array.isArray(s.players)||s.players.length!==2||!Array.isArray(s.log)||s.log.length>1000||s.log.some(x=>typeof x!=='string'))throw Error('Unsupported game file.');
 const ids=new Set(),pendingArt=new Map();
 for(const [i,p] of s.players.entries()){
  if(typeof p.name!=='string'||typeof p.hidden!=='boolean')throw Error('Invalid player.');
  p.hidden=false;
  if(p.sep===undefined)p.sep=0;
  if(p.evoGraveyard===undefined)p.evoGraveyard=[];
  if(p.turnsStarted===undefined){p.turnsStarted=Math.min(1000000,Math.floor((s.turn+(i===0?1:0))/2));if(s.turn===1&&s.active===i&&p.max===0&&p.pp===0){p.max=1;p.pp=1;p.turnsStarted=1;}}
  if(!Number.isInteger(p.turnsStarted)||p.turnsStarted<0||p.turnsStarted>1000000)throw Error('Invalid player turn count.');
  for(const n of ['life','pp','max','ep','sep'])if(!Number.isInteger(p[n])||Math.abs(p[n])>999)throw Error('Invalid counters.');
  for(const z of zones){
   if(!Array.isArray(p[z])||p[z].length>500)throw Error('Invalid zone.');
   for(const c of p[z]){
    if(c?.stackOn!==undefined&&(typeof c.stackOn!=='string'||z!=='field'))throw Error('Invalid field stack.');
    if(c?.attachment!==undefined&&(c.attachment!=='equipment'||z!=='field'||!c.stackOn))throw Error('Invalid equipment attachment.');
    if(c?.tokenRef!==undefined&&(typeof c.tokenRef!=='string'||c.tokenRef.length>100))throw Error('Invalid token reference.');
    if(c?.isToken!==undefined&&typeof c.isToken!=='boolean')throw Error('Invalid token marker.');
    if(c?.text!==undefined&&(typeof c.text!=='string'||c.text.length>20000))throw Error('Invalid card text.');
    if(c?.home!==undefined&&!['deck','evolve','token'].includes(c.home))throw Error('Invalid reset destination.');
    if(c?.refId!==undefined&&(typeof c.refId!=='string'||c.refId.length>100))throw Error('Invalid card-library reference.');
    if(!c||typeof c.id!=='string'||ids.has(c.id)||typeof c.name!=='string'||typeof c.image!=='string'||!['damage','attack','defense'].every(n=>Number.isInteger(c[n])&&Math.abs(c[n])<=999))throw Error('Invalid card.');
    if(c.image){const url=safeImage(c.image);if(url)pendingArt.set(c.id,url);c.image='';}
    c.home=inferHome(c,z);ids.add(c.id);
   }
  }
  for(const c of p.field)if(c.stackOn!==undefined){const root=p.field.find(base=>base.id===c.stackOn);if(!root||root.id===c.id||root.stackOn!==undefined)throw Error('Invalid field stack reference.');}
 }
 for(const [id,url] of pendingArt)runtimeArtOverrides.set(id,url);
 return s;
}
let state=fresh(),history=[],deckPlayer=0;
try{const saved=localStorage.getItem(key);if(saved)state=validate(JSON.parse(saved));}catch(e){console.warn('Saved table could not be restored',e);}
function serializeGame(indent){return JSON.stringify(state,(key,value)=>key==='image'?'':value,indent);}
function persist(){if(globalThis.LAN?.active)return;try{localStorage.setItem(key,serializeGame());}catch(e){$('#log').insertAdjacentHTML('afterbegin','<li>Browser storage unavailable. Export your game to keep it.</li>');}}
function change(message,fn){if(globalThis.LAN?.active)return LAN.update(message,fn);history.push(serializeGame());if(history.length>60)history.shift();fn();state.log.unshift(message);state.log=state.log.slice(0,150);render();persist();}
function shuffle(a){for(let i=a.length-1;i>0;i--){let r;const range=i+1,limit=Math.floor(4294967296/range)*range;do{r=crypto.getRandomValues(new Uint32Array(1))[0];}while(r>=limit);const j=r%range;[a[i],a[j]]=[a[j],a[i]];}}
function safeImage(url){try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}}
function cardHTML(c,p,z){const concealed=isConcealed(p,z),back=c.faceDown||concealed,info=cardInfo(c),statEditors=back?'':liveStatsHTML(c,p);return `<div class="card ${back?'back':''} ${c.rested?'rested':''}" role="${statEditors?'group':'button'}" tabindex="0" draggable="${!concealed&&(!globalThis.LAN?.active||p===LAN.seat)}" data-card="${esc(c.id)}" data-p="${p}" data-source="${z}" aria-label="${back?'Face-down card':esc(c.name)}">${back?'<span class="back-mark" aria-hidden="true">◇</span>':`${artHTML(c,info)}${statEditors}<span class="name">${esc(c.name)}</span>${info.cost&&info.cost!=='-'?`<span class="cost-gem">${esc(info.cost)}</span>`:''}${c.damage||c.attack||c.defense?`<span class="stats">DMG ${c.damage} · ATK ${c.attack>=0?'+':''}${c.attack} · DEF ${c.defense>=0?'+':''}${c.defense}</span>`:''}`}</div>`;}
function zoneHTML(p,z){const cards=state.players[p][z];return `<div class="zone ${z==='hand'?'hand':''}" data-p="${p}" data-zone="${z}"><div class="zone-label"><span>${labels[z]} · ${cards.length}</span>${z==='hand'?`<button data-action="mulligan" data-p="${p}" ${cards.length?'':'disabled'}>${uiIcon('mulligan')}<span>Mulligan</span></button>`:''}${['evolve','graveyard','banished'].includes(z)?`<button data-action="browse" data-p="${p}" data-z="${z}">View</button>`:''}</div><div class="cards">${(z==='hand'||z==='field'||z==='ex'?cards:cards.slice(-1)).map(c=>cardHTML(c,p,z)).join('')||'<span class="empty">Drop cards here</span>'}</div></div>`;}
function counter(p,k,label){return `<div class="counter"><span>${label}</span><button data-counter="${k}" data-p="${p}" data-delta="-1" aria-label="Decrease ${label}">−</button><b>${state.players[p][k]}</b><button data-counter="${k}" data-p="${p}" data-delta="1" aria-label="Increase ${label}">+</button></div>`;}
function resourceControl(p,key,title,tag){return `<div class="resource-control resource-${key}" role="group" aria-label="${esc(title)} for ${esc(state.players[p].name)}"><div class="resource-heading"><span>${title}</span><small>${tag}</small></div><div class="resource-stepper"><button data-counter="${key}" data-p="${p}" data-delta="-1" aria-label="Decrease ${title}" ${state.players[p][key]<=0?'disabled':''}>−</button><output aria-live="polite">${state.players[p][key]}</output><button data-counter="${key}" data-p="${p}" data-delta="1" aria-label="Increase ${title}">+</button></div></div>`;}
function resourcesHTML(p){return `<div class="resource-panel"><section class="resource-family"><h3>Play points</h3><div class="resource-pair">${resourceControl(p,'pp','Available','PP')}${resourceControl(p,'max','Maximum','MAX PP')}</div></section><section class="resource-family evolution-resources"><h3>Evolution points</h3><div class="resource-pair">${resourceControl(p,'ep','Evolution','EP')}${resourceControl(p,'sep','Super Evolution','SEP')}</div></section></div>`;}
function resetPlayers(scope){
 if(globalThis.LAN?.active){if(scope==='both')LAN.command('rematch');else if(Number(scope)===LAN.seat)LAN.command('reset-player');return;}
 const targets=scope==='both'?[0,1]:[Number(scope)];
 if(scope!=='both'&&!['0','1',0,1].includes(scope))throw Error('Choose one player or both players.');
 change(scope==='both'?'Reset both players and shuffled their main decks.':`Reset ${state.players[targets[0]].name} and shuffled their main deck.`,()=>{
  for(const i of targets){
   const p=state.players[i],returned={deck:[],evolve:[]};
   for(const z of zones)for(const c of p[z]){
    const home=inferHome(c,z);if(home==='token'||c.isToken||c.tokenRef||cardInfo(c).token)continue;
    c.home=home;c.rested=false;c.faceDown=false;c.damage=0;c.attack=0;c.defense=0;delete c.stackOn;delete c.attachment;
    returned[home].push(c);
   }
   for(const z of zones)p[z]=returned[z]||[];
   Object.assign(p,{life:20,pp:0,max:0,ep:0,sep:0,turnsStarted:0,hidden:false});shuffle(p.deck);
  }
  if(scope==='both'){state.turn=1;state.active=0;startPlayerTurn(state,0);}else if(targets.includes(state.active))startPlayerTurn(state,state.active);
 });
}
function updateResetSummary(){const scope=$('#reset-scope').value;$('#reset-summary').textContent=scope==='both'?'Both players will be reset. The turn marker returns to Player 1, turn 1.':`${state.players[Number(scope)].name} will be reset. The other player and current turn marker stay as they are.`;}
function openResetDialog(scope='both'){$('#reset-scope').value=String(scope);updateResetSummary();openDialog('reset-dialog');}
function clearMatchUI(){hideTooltip();lookupGeneration++;$('#lookup-notice').hidden=true;evolutionTarget=null;evolutionChoice=null;equipmentContext=null;equipmentChoice=null;destroyTarget=null;textTarget=null;mulliganPlayer=null;mulliganOrder=[];viewPlayer=0;saveView();}
function startRematch(){if(globalThis.LAN?.active){LAN.command('rematch');$('#end-game-dialog').close();return;}clearMatchUI();resetPlayers('both');$('#end-game-dialog').close();}
function startBlankGame(){if(globalThis.LAN?.active){LAN.command('new-game');$('#end-game-dialog').close();return;}clearMatchUI();change('Started a new game with no loaded decks.',()=>state=fresh(false));$('#end-game-dialog').close();}
function fieldGroups(p){const cards=state.players[p].field;return cards.filter(c=>!c.stackOn).map(root=>[root,...cards.filter(c=>c.stackOn===root.id)]);}
function stackFor(p,id){return fieldGroups(p).find(group=>group.some(c=>c.id===id))||[];}
function visualStack(group){return [...group.filter(c=>c.attachment==='equipment'),...group.filter(c=>c.attachment!=='equipment')];}
function stackTop(group){return visualStack(group).at(-1);}
function tapToggleHTML(c,p){return '<button type="button" class="tap-toggle" data-tap-card="'+esc(c.id)+'" data-p="'+p+'" aria-pressed="'+c.rested+'" aria-label="'+(c.rested?'Untap':'Tap')+' card" title="'+(c.rested?'Untap':'Tap')+' card">'+(c.rested?'↶':'↷')+'</button>';}
function destroyButtonHTML(c,p){return '<button type="button" class="destroy-toggle" data-destroy-card="'+esc(c.id)+'" data-p="'+p+'" aria-label="Destroy card" title="Destroy card">×</button>';}
function openDestroyMenu(p,id){const f=locate(p,id);if(!f||!['field','ex'].includes(f.z))return;destroyTarget={p,id};$('#destroy-name').textContent=f.c.faceDown?'Face-down card':f.c.name;openDialog('destroy-dialog');}
function finishDestroy(to){if(!destroyTarget||!['graveyard','banished'].includes(to))return;const {p,id}=destroyTarget,f=locate(p,id);if(f&&['field','ex'].includes(f.z))move(p,id,to);destroyTarget=null;$('#destroy-dialog').close();}
function toggleTapped(p,id){const f=locate(p,id);if(!f||!['field','ex'].includes(f.z))return;const tapped=!f.c.rested;change(state.players[p].name+' '+(tapped?'tapped':'untapped')+' a card.',()=>setCardAttribute(p,id,'rested',tapped));}
function fieldStackHTML(p,group){const ordered=visualStack(group),top=stackTop(group);return `<div class="field-stack ${top.rested?'stack-rested':''}" data-stack="${esc(group[0].id)}" style="--layer-count:${group.length}">${ordered.map((c,i)=>`<div class="stack-layer ${c.attachment==='equipment'?'equipment-layer':''}" style="--layer-index:${i};z-index:${i+1}">${cardHTML(c,p,'field')}</div>`).join('')}${tapToggleHTML(top,p)}${destroyButtonHTML(top,p)}${group.length>1?`<span class="stack-badge">${group.length} layers${ordered.some(c=>c.attachment==='equipment')?' · equip':''}</span>`:''}</div>`;}
function laneHTML(p,z){
 const cards=state.players[p][z],groups=z==='field'?fieldGroups(p):null,count=groups?groups.length:cards.length;
 return `<section class="mat-lane" data-lane="${z}"><h3 class="lane-title"><span>${labels[z]}</span><small>${count}</small></h3><div class="zone mat-drop" data-p="${p}" data-zone="${z}"><div class="cards slot-row">${groups?groups.map(group=>fieldStackHTML(p,group)).join(''):cards.map(c=>cardHTML(c,p,z)).join('')}${Array.from({length:Math.max(0,5-count)},(_,i)=>`<span class="mat-slot" aria-hidden="true"><span>${count+i+1}</span></span>`).join('')}</div></div></section>`;
}
function pileHTML(p,z){
 const cards=state.players[p][z];
 return `<section class="mat-pile mat-${z}"><div class="pile-heading"><span>${labels[z]}</span><small>${cards.length}</small></div><div class="zone pile-drop" data-p="${p}" data-zone="${z}"><div class="cards">${cards.length?cardHTML(cards[cards.length-1],p,z):'<span class="pile-symbol" aria-hidden="true">✦</span>'}</div></div><button data-action="browse" data-p="${p}" data-z="${z}">View ${labels[z]}</button></section>`;
}
function pointTrackHTML(p){
 return `<section class="point-track" aria-label="Play point tracks"><h3>Play Points</h3><div class="point-track-columns">${[['pp','Current'],['max','Max']].map(([key,label])=>`<div class="point-column ${key}"><span class="track-label">${label}</span>${Array.from({length:11},(_,i)=>10-i).map(n=>`<button class="point-pip ${state.players[p][key]===n?'marked':''}" data-action="set-point" data-p="${p}" data-key="${key}" data-value="${n}" aria-label="Set ${label.toLowerCase()} play points to ${n}" aria-pressed="${state.players[p][key]===n}">${n}</button>`).join('')}</div>`).join('')}</div></section>`;
}
function matHTML(p){
 const pl=state.players[p];
 return `<div class="mat-scroll"><div class="playmat" aria-label="${esc(pl.name)} play mat">${pileHTML(p,'evolve')}${pileHTML(p,'banished')}${laneHTML(p,'field')}${laneHTML(p,'ex')}<section class="mat-leader"><span class="pile-heading">Leader</span><span class="leader-sigil" aria-hidden="true">✧</span>${counter(p,'life','Life')}</section><section class="mat-deck"><span class="pile-heading">Main deck</span><button class="deck" data-action="draw" data-p="${p}" data-zone="deck" aria-label="Draw from ${esc(pl.name)} main deck"><span class="deck-sigil" aria-hidden="true">✦</span><strong>${pl.deck.length}</strong><span>Click to draw</span></button><button data-action="browse" data-p="${p}" data-z="deck">Search deck</button></section>${pileHTML(p,'graveyard')}${pointTrackHTML(p)}</div></div>`;
}
function uiIcon(key){
 const paths={
  monitor:'<rect x="2" y="3" width="20" height="14" rx="1"/><path d="M8 22h8m-4-5v5"/>',
  undo:'<path d="m8 3-6 6 6 6M2 9h12a7 7 0 0 1 0 14h-4"/>',
  book:'<path d="M12 5c-3-3-7-3-10-1v16c3-2 7-2 10 0 3-2 7-2 10 0V4c-3-2-7-2-10 1Zm0 0v15"/>',
  settings:'<path d="m9 2-1 3-3 1-3-1-1 4 3 2v3l-3 2 2 4 3-1 3 2 1 3h4l1-3 3-2 3 1 2-4-3-2v-3l3-2-1-4-3 1-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/>',
  deck:'<path d="M4 3h12v16H4Zm3-2h12v16M1 6v16h12"/>',
  layers:'<path d="m12 2 10 6-10 6L2 8Zm-10 11 10 6 10-6M2 18l10 6 10-6"/>',
  grave:'<path d="M6 22V8a6 6 0 0 1 12 0v14M3 22h18M9 10h6m-3-3v9"/>',
  banished:'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 21 21 3"/>',
  activity:'<path d="M8 4H4v18h16V4h-4M8 2h8v5H8Zm-1 9h10M7 15h10M7 19h7"/>',
  play:'<path d="m6 3 14 9-14 9Z" fill="currentColor" stroke="none"/>',
  life:'<path d="M20.8 4.7a5.3 5.3 0 0 0-7.5 0L12 6l-1.3-1.3a5.3 5.3 0 0 0-7.5 7.5L12 21l8.8-8.8a5.3 5.3 0 0 0 0-7.5Z" fill="currentColor" stroke="none"/>',
  pp:'<path d="m12 2 8 10-8 10-8-10Z"/><path d="m12 2-3 10 3 10 3-10Zm-8 10h16"/>',
  max:'<path d="m12 2 8 7-8 7-8-7Z"/><path d="m4 13 8 7 8-7M4 17l8 6 8-6"/>',
  ep:'<path d="m5 8 7-5 7 5-7 5ZM5 13l7 5 7-5M5 18l7 5 7-5"/>',
  sep:'<path d="m12 2 9 10-9 10-9-10Z"/><path d="m12 6 1.7 4.3L18 12l-4.3 1.7L12 18l-1.7-4.3L6 12l4.3-1.7Z" fill="currentColor" stroke="none"/>',
  draw:'<rect x="3" y="3" width="10" height="15" rx="2"/><path d="M6 21h10a2 2 0 0 0 2-2V9m-4 4 5 4 4-4m-4-8v12"/>',
  shuffle:'<path d="M3 5h3c5 0 7 14 12 14h3m-4-4 4 4-4 4M3 19h3c2 0 4-3 6-7s4-7 6-7h3m-4-4 4 4-4 4"/>',
  token:'<circle cx="12" cy="7" r="4"/><circle cx="5" cy="17" r="4"/><circle cx="19" cy="17" r="4"/>',
  mulligan:'<path d="M3 9a9 9 0 0 1 16-3l2 3M21 3v6h-6M21 15A9 9 0 0 1 5 18l-2-3M3 21v-6h6"/><rect x="9" y="8" width="6" height="8" rx="1"/>',
  ready:'<rect x="11" y="3" width="10" height="16" rx="2"/><path d="M9 21a7 7 0 0 1-6-11l3-3M2 7h4v4"/>',
  reset:'<path d="M3 9a9 9 0 1 1 0 6M3 3v6h6"/>'
 };
 return '<svg class="ui-icon icon-'+key+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(paths[key]||paths.draw)+'</svg>';
}
function compactResource(p,key,label){const short={life:'Life',pp:'PP',max:'Max PP',ep:'Evo Points',sep:'Super Evo Points'};return `<div class="compact-resource resource-${key}"><span title="${esc(label)}">${uiIcon(key)}${short[key]||label}</span><button data-counter="${key}" data-p="${p}" data-delta="-1" aria-label="Decrease ${label} for ${esc(state.players[p].name)}">−</button><b>${state.players[p][key]}</b><button data-counter="${key}" data-p="${p}" data-delta="1" aria-label="Increase ${label} for ${esc(state.players[p].name)}">+</button></div>`;}
function boardLaneHTML(p,z,opponent){
 const cards=state.players[p][z],groups=z==='field'?fieldGroups(p):null,count=groups?groups.length:cards.length;
 return `<section class="arena-lane lane-${z}" aria-label="${opponent?'Opponent':'Your'} ${z==='field'?'Field':'EX Area'}"><h3><span>${opponent?'Opponent':'Your'}</span><strong>${z==='field'?'Field':'EX Area'}</strong><small>${count} card${count===1?'':'s'}</small></h3><div class="arena-drop zone" data-zone="${z}" data-p="${p}"><div class="arena-cards" style="--slots:${Math.max(5,count)}">${groups?groups.map(g=>fieldStackHTML(p,g)).join(''):cards.map(c=>`<div class="arena-card-slot">${cardHTML(c,p,z)}${tapToggleHTML(c,p)}${destroyButtonHTML(c,p)}</div>`).join('')}${Array.from({length:Math.max(0,5-count)},()=>'<span class="arena-empty" aria-hidden="true"></span>').join('')}</div></div></section>`;
}
function boardPileHTML(p,z){const cards=state.players[p][z],icon={graveyard:'grave',evoGraveyard:'layers',banished:'banished',evolve:'layers'}[z]||'deck',label=z==='evoGraveyard'?'Evo Cemetery <small>(Advanced)</small>':z==='evolve'?'Evo/Advance Deck':esc(labels[z]);return `<section class="board-pile pile-${z}"><button class="pile-tile zone" data-action="browse" data-p="${p}" data-z="${z}" data-zone="${z}" aria-label="View ${esc(labels[z])}: ${cards.length} cards">${uiIcon(icon)}<span class="pile-copy"><span class="pile-name">${label}</span><strong>${cards.length}</strong></span></button></section>`;}
function deckTileHTML(p,z,opponent){const pl=state.players[p],main=z==='deck';return `<section class="board-pile pile-${main?'main':'evolve'}"><button class="deck-tile zone" data-p="${p}" data-zone="${z}" data-action="${main?'draw':'browse'}" ${main?'':`data-z="evolve"`} aria-label="${main?'Draw from Main deck':'View Evo/Advance deck'}">${uiIcon(main?'deck':'layers')}<span>${main?'Main Deck':'Evo/Advance'}</span><strong>${pl[z].length}</strong></button>${main?`<button class="deck-search" data-action="browse" data-p="${p}" data-z="deck" aria-label="Search Main deck" title="Search Main deck" ${opponent&&!showBothHands?'disabled':''}>${uiIcon('search')}</button>`:''}</section>`;}
function seatBoardHTML(p,opponent){const pl=state.players[p];return `<div class="seat-board ${opponent?'opponent-seat':'local-seat'} ${state.active===p?'active-seat':''}"><section class="seat-sidebar"><details class="seat-life" data-p="${p}"><summary title="Edit Life" aria-label="Life counter">${uiIcon('life')}<b>${pl.life}</b></summary><div class="life-popover">${compactResource(p,'life','Life')}</div></details><div class="seat-resources"><div class="seat-identity"><strong>${opponent?'OPPONENT':'YOU'}</strong><span>${esc(pl.name)}</span></div>${compactResource(p,'pp','Available PP')}${compactResource(p,'max','Maximum PP')}${compactResource(p,'ep','Evolution · EP')}${compactResource(p,'sep','Super Evo · SEP')}</div><div class="deck-rail">${deckTileHTML(p,'deck',opponent)}${deckTileHTML(p,'evolve',opponent)}</div><div class="seat-buttons"><button data-action="load" data-p="${p}">Load deck</button><button data-action="reset-player" data-p="${p}">Reset</button></div></section><div class="battle-lanes">${opponent?boardLaneHTML(p,'ex',true)+boardLaneHTML(p,'field',true):boardLaneHTML(p,'field',false)+boardLaneHTML(p,'ex',false)}</div><div class="discard-rail">${boardPileHTML(p,'graveyard')}${boardPileHTML(p,'evoGraveyard')}${boardPileHTML(p,'banished')}</div></div>`;}
function setConnectionButton(label){$('#lan-play').innerHTML=uiIcon('monitor')+'<span>'+esc(label)+'</span><span class="connection-chevron" aria-hidden="true">▾</span>';}
function activityHTML(){return '<li class="activity-current">'+uiIcon('play')+'<strong>Turn '+state.turn+' · Player '+(state.active+1)+'</strong></li>'+state.log.map(message=>'<li class="activity-entry"><span class="activity-bullet" aria-hidden="true">›</span><span>'+esc(message)+'</span></li>').join('');}
function handResourceSummary(p,side){const pl=state.players[p],items=side==='left'?[['life','Life'],['pp','PP'],['max','Max PP']]:[['ep','Evo Points'],['sep','Super Evo Points']];return `<section class="hand-resources hand-resources-${side}" aria-label="${esc(pl.name)} resource summary"><dl>${items.map(([key,label])=>`<div class="hand-resource hand-resource-${key}"><dt>${uiIcon(key)}<span>${label}</span></dt><dd>${pl[key]}</dd></div>`).join('')}</dl></section>`;}
function handStripHTML(p,opponent){const cards=state.players[p].hand;return `${opponent?'':handResourceSummary(p,'left')}<div class="hand-caption">${opponent?'Opponent hand':'Your hand'} · ${cards.length}${opponent&&!showBothHands?' · concealed':''}</div><div class="hand-fan" data-zone="hand" data-p="${p}" style="--hand-count:${Math.max(1,cards.length)}">${cards.map(c=>`<div class="hand-card-slot">${cardHTML(c,p,'hand')}</div>`).join('')||'<span class="hand-empty">No cards in hand</span>'}</div>${opponent?'':handResourceSummary(p,'right')}`;}
function renderInspector(){
 if(inspectedCard){const f=locate(inspectedCard.p,inspectedCard.id);if(f&&!isConcealed(inspectedCard.p,f.z)){cardMenu(inspectedCard.p,inspectedCard.id);return;}}
 inspectedCard=null;$('#inspector-content').innerHTML='';$('#inspector-actions').innerHTML='';
}
function render(){
 if(globalThis.LAN?.active){viewPlayer=LAN.seat;showBothHands=false;}
 const openLifeSeats=[...document.querySelectorAll('.seat-life[open]')].map(el=>Number(el.dataset.p));
 hideTooltip(false);const opponent=1-viewPlayer;
 $('#undo').innerHTML=uiIcon('undo')+'<span>Undo</span>';$('#open-library').innerHTML=uiIcon('book')+'<span>Card library</span>';$('.game-menu>summary').innerHTML=uiIcon('settings')+'<span>Game</span><span aria-hidden="true">▾</span>';
 $('#turn').textContent=`Player ${state.active+1} · Turn ${state.turn}`;
 $('#undo').disabled=!history.length;
 $('#opponent-hand').innerHTML=handStripHTML(opponent,true);
 $('#opponent-board').innerHTML=seatBoardHTML(opponent,true);
 $('#local-board').innerHTML=seatBoardHTML(viewPlayer,false);
 $('#local-hand').innerHTML=handStripHTML(viewPlayer,false);
 if(!globalThis.LAN?.active)setConnectionButton('Local · Player '+(viewPlayer+1));
 $('#view-player').value=String(viewPlayer);$('#show-hands').checked=showBothHands;
 $('#table-actions').innerHTML=`<button data-action="draw" data-p="${viewPlayer}">${uiIcon('draw')}<span>Draw</span></button><button data-action="shuffle" data-p="${viewPlayer}">${uiIcon('shuffle')}<span>Shuffle</span></button><button data-action="token" data-p="${viewPlayer}">${uiIcon('token')}<span>Tokens</span></button><button data-action="mulligan" data-p="${viewPlayer}" ${state.players[viewPlayer].hand.length?'':'disabled'}>${uiIcon('mulligan')}<span>Mulligan</span></button><button data-action="ready" data-p="${viewPlayer}">${uiIcon('ready')}<span>Untap field</span></button>`;
 $('#view-notice').textContent=showBothHands?'Testing view · both hands visible':'Local seat view · opposite hand concealed';
 $('#log').innerHTML=activityHTML();
 $('#activity-status').textContent=globalThis.LAN?.active?'Host session':'Autosaved locally';
 for(const p of openLifeSeats){const lifeMenu=document.querySelector('.seat-life[data-p="'+p+'"]');if(lifeMenu)lifeMenu.open=true;}
 renderInspector();if(globalThis.LAN?.active)LAN.decorate();
}
function locate(p,id){for(const z of zones){const n=state.players[p][z].findIndex(c=>c.id===id);if(n>=0)return {z,n,c:state.players[p][z][n]};}return null;}
function detachLayer(p,id){
 const group=stackFor(p,id);if(!group.length)return;
 const chosen=group.find(c=>c.id===id);delete chosen.stackOn;delete chosen.attachment;
 if(group[0].id===id&&group.length>1){const next=group.slice(1).find(c=>c.attachment!=='equipment');if(next){delete next.stackOn;for(const c of group.slice(1).filter(c=>c!==next))c.stackOn=next.id;}else for(const c of group.slice(1)){delete c.stackOn;delete c.attachment;delete c.attachment;}}
}
function clearDepartingCard(c){delete c.stackOn;delete c.attachment;c.rested=false;c.damage=0;c.attack=0;c.defense=0;}
function leaveEvolvedStack(p,id,to){
 const group=stackFor(p,id);if(!group.length||!group.some(c=>c.attachment!=='equipment'&&inferHome(c,'field')==='evolve'))return false;
 const baseDestination=to==='banished'?'banished':'graveyard';
 change(state.players[p].name+' removed an evolved/advanced stack from the Field.',()=>{
  const ids=new Set(group.map(c=>c.id));state.players[p].field=state.players[p].field.filter(c=>!ids.has(c.id));
  for(const c of group){const destination=c.attachment==='equipment'?'graveyard':inferHome(c,'field')==='evolve'?'evoGraveyard':baseDestination;clearDepartingCard(c);state.players[p][destination].push(c);}
  inspectedCard=null;
 });return true;
}
function move(p,id,to,bottom=false){const f=locate(p,id);if(!f||!zones.includes(to))return;if(f.z==='field'&&to==='field'){separateLayer(p,id);return;}if(f.z==='field'&&f.c.attachment!=='equipment'&&leaveEvolvedStack(p,id,to))return;change(`${state.players[p].name} moved a card from ${labels[f.z]} to ${labels[to]}.`,()=>{if(f.z==='field')detachLayer(p,id);const c=state.players[p][f.z].splice(f.n,1)[0];delete c.stackOn;delete c.attachment;if(to!=='field'){c.rested=false;c.damage=0;c.attack=0;c.defense=0;}if(to==='deck')c.faceDown=false;bottom?state.players[p][to].push(c):state.players[p][to].unshift(c);});}
function setCardAttribute(p,id,key,value){const f=locate(p,id);if(!f)return;let group=f.z==='field'&&['rested','damage','attack','defense'].includes(key)&&f.c.attachment!=='equipment'?stackFor(p,id):[f.c];if(key!=='rested')group=group.filter(c=>c.attachment!=='equipment');for(const c of group)c[key]=value;}
function liveStat(c,key){const base=Number(cardInfo(c)[key]);return Number.isInteger(base)&&cardInfo(c)[key]!=='-'?base+(c[key]||0):null;}
function liveStatsHTML(c,p,large=false){
 const attack=liveStat(c,'attack'),defense=liveStat(c,'defense');if(attack===null||defense===null)return '';
 return `<div class="live-stats ${large?'live-stats-large':''}" aria-label="Current game stats">${large?'<small>Current game only</small>':''}<label><span>ATK</span><input type="number" step="1" value="${attack}" ${globalThis.LAN?.active&&p!==LAN.seat?'disabled':''} data-live-stat="attack" data-stat-owner="${p}" data-stat-card="${esc(c.id)}" aria-label="Current attack for ${esc(c.name)}"></label><span class="stat-divider">/</span><label><span>DEF</span><input type="number" step="1" value="${defense}" ${globalThis.LAN?.active&&p!==LAN.seat?'disabled':''} data-live-stat="defense" data-stat-owner="${p}" data-stat-card="${esc(c.id)}" aria-label="Current defense for ${esc(c.name)}"></label></div>`;
}
function gameStatsHTML(c){if(!c.id)return '';for(let p=0;p<state.players.length;p++)if(locate(p,c.id)&&!isConcealed(p,locate(p,c.id).z))return liveStatsHTML(c,p,true);return '';}
function setLiveStat(p,id,key,value){
 const found=locate(p,id);if(!found||isConcealed(p,found.z)||!['attack','defense'].includes(key))throw Error('Choose a visible card stat.');
 const printed=cardInfo(found.c)[key],base=Number(printed),modifier=value-base;
 if(printed==='-'||!Number.isInteger(base)||!Number.isInteger(value)||Math.abs(modifier)>999)throw Error('Enter a whole-number stat within 999 of its printed value.');
 if(found.c[key]===modifier)return;
 change(`${state.players[p].name} set ${found.c.name} ${key==='attack'?'ATK':'DEF'} to ${value}.`,()=>setCardAttribute(p,id,key,modifier));
}
function commitLiveStatInput(input){const p=Number(input.dataset.statOwner),id=input.dataset.statCard,key=input.dataset.liveStat;if(input.value.trim()===''){const f=locate(p,id);if(f)input.value=liveStat(f.c,key);return;}try{setLiveStat(p,id,key,Number(input.value));}catch(error){const f=locate(p,id);if(f)input.value=liveStat(f.c,key);alert(error.message);}}
function separateLayer(p,id){if(stackFor(p,id).length<2)return;change(`${state.players[p].name} separated a field card from its stack.`,()=>detachLayer(p,id));}
function placeEvolution(p,baseId,evolveId){
 const base=locate(p,baseId),evo=locate(p,evolveId);
 if(!base||base.z!=='field'||!evo||evo.z!=='evolve')throw Error('Choose a field card and a card currently in your evolve deck.');
 const group=stackFor(p,baseId),root=group[0],top=stackTop(group);
 change(`${state.players[p].name} placed ${evo.c.name} over ${base.c.name}.`,()=>{
  const c=state.players[p].evolve.splice(evo.n,1)[0];c.home=inferHome(c,'evolve');c.stackOn=root.id;
  for(const key of ['rested','damage','attack','defense'])c[key]=top[key];
  state.players[p].field.push(c);
 });
}
function stackFieldCard(p,id,targetId){
 const moving=locate(p,id),target=locate(p,targetId);
 if(!moving||moving.z!=='field'||!target||target.z!=='field'||id===targetId)return;
 change(`${state.players[p].name} stacked ${moving.c.name} over ${target.c.name}.`,()=>{
  detachLayer(p,id);const root=stackFor(p,targetId)[0];moving.c.stackOn=root.id;
  state.players[p].field.splice(state.players[p].field.indexOf(moving.c),1);state.players[p].field.push(moving.c);
 });
}
function isEquipment(c){return /Equipment/i.test(cardInfo(c).cardType||'');}
function equipCard(p,targetId,equipmentId){
 const target=locate(p,targetId),equipment=locate(p,equipmentId);
 if(!target||target.z!=='field'||!equipment||targetId===equipmentId||!isEquipment(equipment.c)||isConcealed(p,equipment.z)||(equipment.z==='deck'&&p!==viewPlayer&&!showBothHands))throw Error('Choose an equipment card and a different field target.');
 change(`${state.players[p].name} placed ${equipment.c.name} underneath ${target.c.name}.`,()=>{
  if(equipment.z==='field')detachLayer(p,equipmentId);
  const root=stackFor(p,targetId)[0],source=locate(p,equipmentId),c=state.players[p][source.z].splice(source.n,1)[0];
  c.stackOn=root.id;c.attachment='equipment';state.players[p].field.push(c);inspectedCard={p,id:targetId};
 });
}
function equipmentCandidates(){
 if(!equipmentContext)return [];const {p,id,mode}=equipmentContext;
 if(mode==='target')return fieldGroups(p).map(stackTop).filter(c=>c.id!==id&&c.attachment!=='equipment');
 return zones.flatMap(z=>isConcealed(p,z)||(z==='deck'&&p!==viewPlayer&&!showBothHands)?[]:state.players[p][z].filter(c=>c.id!==id&&isEquipment(c)).map(c=>c));
}
function renderEquipmentPicker(){
 if(!equipmentContext)return;const {p,id,mode}=equipmentContext,subject=locate(p,id),q=normalizedName($('#equipment-search').value),choices=equipmentCandidates().filter(c=>normalizedName(c.name).includes(q));
 if(!choices.some(c=>c.id===equipmentChoice))equipmentChoice=choices[0]?.id||null;
 $('#equipment-title').textContent=mode==='target'?'Choose a field target':'Choose equipment';
 $('#equipment-description').textContent=subject?mode==='target'?`Place ${subject.c.name} underneath the chosen target.`:`Place equipment underneath ${subject.c.name}.`:'The selected card is no longer available.';
 $('#equipment-list').innerHTML=choices.map(c=>`<button type="button" class="evolution-option ${c.id===equipmentChoice?'chosen':''}" data-equipment-choice="${esc(c.id)}" aria-pressed="${c.id===equipmentChoice}"><span class="evolution-thumbnail">${artHTML(c)}</span><strong>${esc(c.name)}</strong><small>${esc(labels[locate(p,c.id).z])}</small></button>`).join('')||'<p class="empty">No matching cards available.</p>';
 const selected=choices.find(c=>c.id===equipmentChoice);$('#equipment-preview').innerHTML=selected?detailsHTML(selected):'<p class="empty">Select a card to inspect it.</p>';$('#equipment-confirm').disabled=!selected;
}
function openEquipmentPicker(p,id){const selected=locate(p,id);if(!selected||isConcealed(p,selected.z))return;const mode=isEquipment(selected.c)?'target':'equipment';if(mode==='equipment'&&selected.z!=='field')return;equipmentContext={p,id,mode};equipmentChoice=null;$('#equipment-search').value='';$('#equipment-error').textContent='';renderEquipmentPicker();openDialog('equipment-dialog');}
function renderEvolutionPicker(){
 if(!evolutionTarget)return;
 const {p,id}=evolutionTarget,base=locate(p,id),query=normalizedName($('#evolution-search').value),cards=state.players[p].evolve.filter(c=>normalizedName(c.name).includes(query));
 if(!cards.some(c=>c.id===evolutionChoice))evolutionChoice=cards[0]?.id||null;
 $('#evolution-base').textContent=base?`Place the chosen card over ${base.c.name}.`:'The base card is no longer available.';
 $('#evolution-list').innerHTML=cards.map(c=>`<button type="button" class="evolution-option ${c.id===evolutionChoice?'chosen':''}" data-evolution-choice="${esc(c.id)}" aria-pressed="${c.id===evolutionChoice}"><span class="evolution-thumbnail">${artHTML(c)}</span><strong>${esc(c.name)}</strong></button>`).join('')||'<p class="empty">No evolve-deck cards match this search.</p>';
 const chosen=state.players[p].evolve.find(c=>c.id===evolutionChoice);
 $('#evolution-preview').innerHTML=chosen?detailsHTML(chosen):'<p class="empty">Choose a card from the evolve deck.</p>';
 $('#evolution-place').disabled=!chosen||base?.z!=='field';
}
function openEvolutionPicker(p,id){const f=locate(p,id);if(!f||f.z!=='field')return;evolutionTarget={p,id};evolutionChoice=null;$('#evolution-search').value='';$('#evolution-error').textContent='';renderEvolutionPicker();openDialog('evolution-dialog');}
function draw(p){if(!state.players[p].deck.length){alert('The main deck is empty. Resolve the game outcome manually.');return;}change(`${state.players[p].name} drew a card.`,()=>state.players[p].hand.push(state.players[p].deck.shift()));}
function renderMulliganOrder(){
 if(mulliganPlayer===null)return;
 const p=mulliganPlayer;
 $('#mulligan-title').textContent=`Mulligan · ${state.players[p].name}`;
 $('#mulligan-description').textContent=`Return all ${mulliganOrder.length} hand cards to the bottom in the order below, then draw ${mulliganOrder.length}. The deck will not be shuffled.`;
 $('#mulligan-order').innerHTML=mulliganOrder.map((id,i)=>{const f=locate(p,id),c=f?.c;return `<li><span class="mulligan-position">${i+1}</span><div class="mulligan-thumbnail">${c?cardHTML(c,p,f.z):''}</div><div class="mulligan-name"><strong>${c?esc(c.name):'Card no longer available'}</strong><small>${i===mulliganOrder.length-1?'Bottom card of the deck':i===0?'First card in the returned group':'Returned above the cards below'}</small></div><div class="mulligan-reorder"><button type="button" data-reorder="${i}" data-direction="-1" ${i===0?'disabled':''} aria-label="Move card ${i+1} up">↑</button><button type="button" data-reorder="${i}" data-direction="1" ${i===mulliganOrder.length-1?'disabled':''} aria-label="Move card ${i+1} down">↓</button></div></li>`;}).join('');
 $('#mulligan-confirm').disabled=!mulliganOrder.length;
}
function openMulligan(p){if(!state.players[p]?.hand.length||isConcealed(p,'hand'))return;mulliganPlayer=p;mulliganOrder=state.players[p].hand.map(c=>c.id);$('#mulligan-error').textContent='';renderMulliganOrder();openDialog('mulligan-dialog');}
function reorderMulligan(index,direction){const destination=index+direction;if(!Number.isInteger(index)||![-1,1].includes(direction)||index<0||index>=mulliganOrder.length||destination<0||destination>=mulliganOrder.length)return;[mulliganOrder[index],mulliganOrder[destination]]=[mulliganOrder[destination],mulliganOrder[index]];renderMulliganOrder();}
function mulliganHand(p,order){
 const pl=state.players[p];
 if(!pl||!Array.isArray(order)||!pl.hand.length||order.length!==pl.hand.length||new Set(order).size!==order.length||order.some(id=>!pl.hand.some(c=>c.id===id)))throw Error('The hand has changed. Cancel and reopen Mulligan to choose the order again.');
 const returned=order.map(id=>pl.hand.find(c=>c.id===id)),count=returned.length;
 change(`${pl.name} returned their entire hand (${count} cards) to the bottom in the chosen order and drew ${count}.`,()=>{
  for(const c of returned){c.rested=false;c.faceDown=false;c.damage=0;c.attack=0;c.defense=0;delete c.stackOn;delete c.attachment;}
  pl.deck.push(...returned);pl.hand=pl.deck.splice(0,count);pl.hidden=false;
 });
}
function matchingTokens(query='',kind=''){
 const q=normalizedName(query);
 return tokenCatalog.tokens.filter(t=>(!kind||t.cardType.split(' / ')[0]===kind)&&normalizedName([t.name,t.cardType,t.class,t.trait,t.text].join(' ')).includes(q));
}
function renderTokenPicker(){
 const matches=matchingTokens($('#token-search').value,$('#token-kind').value);
 if(!matches.some(t=>t.id===selectedToken)){selectedToken=matches[0]?.id||null;const next=tokenById.get(selectedToken);$('#token-destination').value=/^(Spell|Crest)/.test(next?.cardType||'')?'ex':'field';}
 $('#token-count').textContent=`${matches.length} of ${tokenCatalog.tokens.length} English token entries`;
 $('#token-list').innerHTML=matches.map(t=>`<button type="button" class="token-option ${t.id===selectedToken?'chosen':''}" data-token-pick="${esc(t.id)}" aria-pressed="${t.id===selectedToken}"><strong>${esc(t.name)}</strong><span>${esc(t.cardType.split(' / ')[0])} · ${esc(t.class||'Neutral')}</span></button>`).join('')||'<p class="empty">No tokens match this search.</p>';
 const t=tokenById.get(selectedToken);
 $('#token-preview').innerHTML=t?detailsHTML({name:t.name,tokenRef:t.id,image:''}):'<p class="empty">Choose a token to inspect its complete rules text.</p>';
 $('#token-create').disabled=!t;
}
function openTokenPicker(p){
 tokenPlayer=p;selectedToken=null;
 $('#token-title').textContent=`Add tokens · ${state.players[p].name}`;
 $('#token-search').value='';$('#token-kind').value='';$('#token-quantity').value='1';$('#token-destination').value='field';$('#token-error').textContent='';
 renderTokenPicker();openDialog('token-dialog');
}
function addTokens(p,id,count,destination){
 const token=tokenById.get(id);
 if(!state.players[p]||!token||!Number.isInteger(count)||count<1||count>20||!['field','ex'].includes(destination))throw Error('Choose a token, a quantity from 1 to 20, and a destination.');
 change(`${state.players[p].name} created ${count} ${token.name} token${count===1?'':'s'} in ${labels[destination]}.`,()=>{
  for(let n=0;n<count;n++)state.players[p][destination].push({...card(token.name,'token'),tokenRef:token.id,isToken:true});
 });
}
function removeToken(p,id){const found=locate(p,id);if(!found||!cardInfo(found.c).token)return;change(`${state.players[p].name} removed a ${found.c.name} token.`,()=>{if(found.z==='field')detachLayer(p,id);state.players[p][found.z].splice(found.n,1);});}
function browse(p,z){if(isConcealed(p,z)||(z==='deck'&&p!==viewPlayer&&!showBothHands))return;$('#card-title').textContent=`${state.players[p].name} · ${labels[z]} (${state.players[p][z].length})`;$('#card-preview').innerHTML=`<div class="cards">${state.players[p][z].map(c=>cardHTML(c,p,z)).join('')||'<p>This zone is empty.</p>'}</div>`;$('#card-actions').innerHTML='';openDialog('card-dialog');}
function openDialog(id){hideTooltip();const d=$('#'+id);if(!d.open)d.showModal();}
function syncLibraryTokens(entries=cardLibrary?.cards||[],replaceExisting=false){
 if(!cardLibrary)return;
 for(const c of entries.filter(c=>c.token)){
  const old=tokenByName.get(normalizedName(c.name)),token={...c};
  if(old&&!replaceExisting){for(const id of [c.id,...c.printings])tokenById.set(id,old);continue;}
  if(old){const i=tokenCatalog.tokens.indexOf(old);if(i>=0)tokenCatalog.tokens[i]=token;tokenById.set(old.id,token);}else tokenCatalog.tokens.push(token);
  tokenByName.set(normalizedName(c.name),token);for(const id of [c.id,...c.printings])tokenById.set(id,token);
 }
 tokenCatalog.tokens.sort((a,b)=>a.name.localeCompare(b.name));
}
function renderLibrary(){
 if(!cardLibrary)return;
 const found=cardLibrary.search($('#library-search').value,$('#library-type').value,$('#library-class').value);
 if(!found.some(c=>c.id===libraryChoice))libraryChoice=found[0]?.id||null;
 $('#library-count').textContent=`${found.length.toLocaleString()} matching entries · ${cardLibrary.printingCount.toLocaleString()} printing IDs indexed · ${cardLibrary.packs.map(p=>p.name+' '+p.version).join(' + ')}`;
 const incomplete=cardLibrary.packs.find(p=>p.coverage&&!p.coverage.standardCoverageVerified);
 $('#library-coverage').textContent=incomplete?`Coverage audit incomplete: ${incomplete.coverage.verifiedStandardPrintings.toLocaleString()} official Standard printing IDs verified against a gallery listing ${incomplete.coverage.expectedStandardPrintings.toLocaleString()}. Other entries use community references. Full Standard coverage and legality are not certified.`:'Check card sources, release dates, errata, and format restrictions.';
 $('#library-results').innerHTML=found.slice(0,libraryLimit).map(c=>`<button type="button" class="token-option ${c.id===libraryChoice?'chosen':''}" data-library-card="${esc(c.id)}" aria-pressed="${c.id===libraryChoice}"><strong>${esc(c.name)}</strong><span>${esc(c.cardType)} · ${esc(c.class||'Class unspecified')} · ${esc(c.id)}</span></button>`).join('')||'<p class="empty">No cards match.</p>';
 $('#library-more').hidden=found.length<=libraryLimit;
 const chosen=cardLibrary.cards.find(c=>c.id===libraryChoice);
 $('#library-preview').innerHTML=chosen?detailsHTML({name:chosen.name,refId:chosen.id,home:chosen.home,image:''}):'<p class="empty">Select a card to read its complete text.</p>';
 $('#library-add').disabled=!chosen||Boolean(globalThis.LAN?.waiting);
}
function openLibrary(){libraryLimit=60;libraryChoice=null;$('#library-search').value='';$('#library-type').value='';$('#library-class').innerHTML='<option value="">All classes</option>'+[...new Set(cardLibrary.cards.map(c=>c.class).filter(Boolean))].sort().map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');$('#library-class').value='';$('#library-message').textContent='';renderLibrary();openDialog('library-dialog');}
function cardMenu(p,id,showDialog=false,anchor=null){
 clearTimeout(hoverTimer);
 const f=locate(p,id);if(!f||isConcealed(p,f.z))return;
 const group=f.z==='field'?stackFor(p,id):[];
 $('#card-title').textContent=f.c.faceDown?'Face-down card':f.c.name;
 $('#inspector-content').innerHTML=(f.c.faceDown?'':detailsHTML(f.c,false))+(group.length>1?`<div class="stack-inspector"><span>Stack layers · bottom to top</span><div>${visualStack(group).map((c,i)=>`<button data-inspect-layer="${esc(c.id)}" class="${c.id===id?'current-layer':''}">${i+1}. ${c.faceDown?'Face-down card':esc(c.name)}${c.attachment==='equipment'?' · Equipment':''}</button>`).join('')}</div><small>Leaving the Field sends evolved/advanced layers to their cemetery and the base to Cemetery (or Banished when chosen). Use Separate this card to split layers manually.</small></div>`:'');
 $('#inspector-content').onclick=e=>{const b=e.target.closest('[data-inspect-layer]');if(b){e.stopPropagation();cardMenu(p,b.dataset.inspectLayer);}};
 $('#inspector-actions').innerHTML=`<button data-evolve class="accent" ${f.z==='field'?'':'disabled'} title="Choose a card from the evolve deck to place over this field card">Evolve / Advance</button><button data-equip ${f.z==='field'||isEquipment(f.c)?'':'disabled'}>${isEquipment(f.c)?'Equip to…':'Equip'}</button>`+zones.filter(z=>z!==f.z).map(z=>`<button data-move="${z}">To ${labels[z]}</button>`).join('')+(group.length>1?'<button data-separate>Separate this card</button>':'')+(cardInfo(f.c).token?'<button data-remove-token>Remove token</button>':'')+`<button data-bottom>To deck bottom</button><button data-edit-text>Edit card text</button><button data-mod="rested">${f.c.rested?'Untap':'Tap'}</button><button data-mod="faceDown">${f.c.faceDown?'Turn face up':'Turn face down'}</button>`;
 $('#inspector-actions').onchange=null;
 $('#inspector-actions').onclick=e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.hasAttribute('data-evolve')){openEvolutionPicker(p,id);}
  else if(b.hasAttribute('data-equip')){openEquipmentPicker(p,id);}
  else if(b.hasAttribute('data-separate')){separateLayer(p,id);cardMenu(p,id);}
  else if(b.hasAttribute('data-remove-token')){removeToken(p,id);$('#card-dialog').close();}
  else if(b.hasAttribute('data-edit-text')){
   if(f.c.faceDown){alert('Turn this card face up before editing its text.');return;}
   textTarget={p,id};$('#text-title').textContent=f.c.name;$('#rules-text').value=cardInfo(f.c).text;openDialog('text-dialog');
  }else if(b.dataset.move||b.hasAttribute('data-bottom')){move(p,id,b.dataset.move||'deck',b.hasAttribute('data-bottom'));$('#card-dialog').close();}
  else if(b.dataset.mod){change(`${state.players[p].name} changed a card's position.`,()=>setCardAttribute(p,id,b.dataset.mod,!f.c[b.dataset.mod]));cardMenu(p,id);}
 };
 if(globalThis.LAN?.active&&p!==LAN.seat)$('#inspector-actions').innerHTML='';
 inspectedCard={p,id};const box=$('#card-tooltip');
 box.innerHTML='<div class="popup-toolbar"><strong>Card inspection</strong><button data-popup-close aria-label="Close card inspection">Close ×</button></div><div class="popup-details">'+(f.c.faceDown?'<p>Face-down card</p>':$('#inspector-content').innerHTML)+'</div><div class="actions popup-actions">'+$('#inspector-actions').innerHTML+'</div>'+(f.c.faceDown?'':referenceHTML(f.c));
 box.onclick=e=>{e.stopPropagation();if(e.target.closest('[data-popup-close]')){hideTooltip();return;}if(e.target.closest('.popup-actions'))$('#inspector-actions').onclick(e);else $('#inspector-content').onclick(e);};
 box.onchange=null;
 placePopup(anchor||popupAnchor(p,id));
}
document.addEventListener('click',e=>{const destroyed=e.target.closest('[data-destroy-card]');if(destroyed){e.preventDefault();openDestroyMenu(Number(destroyed.dataset.p),destroyed.dataset.destroyCard);return;}const tap=e.target.closest('[data-tap-card]');if(tap){e.preventDefault();toggleTapped(Number(tap.dataset.p),tap.dataset.tapCard);return;}if(e.target.closest('[data-live-stat]'))return;const close=e.target.closest('[data-close]');if(close){close.closest('dialog').close();return;}const c=e.target.closest('[data-card]');if(c){cardMenu(Number(c.dataset.p),c.dataset.card,false,c);return;}if(!e.target.closest('#card-tooltip'))hideTooltip();const b=e.target.closest('[data-action],[data-counter]');if(!b)return;const p=Number(b.dataset.p),pl=state.players[p];if(b.dataset.counter){const k=b.dataset.counter;if(!['life','pp','max','ep','sep'].includes(k))return;const n=pl[k]+Number(b.dataset.delta);if(n < (k==='life'?-999:0)||n>999)return;change(`${pl.name}: ${k} → ${n}.`,()=>pl[k]=n);return;}switch(b.dataset.action){case'set-point':{const key=b.dataset.key,n=Number(b.dataset.value);if(!['pp','max'].includes(key)||!Number.isInteger(n)||n<0||n>10)return;change(`${pl.name}: ${key} → ${n}.`,()=>pl[key]=n);break;}case'reset-player':openResetDialog(p);break;case'draw':draw(p);break;case'shuffle':change(`${pl.name} shuffled their main deck.`,()=>shuffle(pl.deck));break;case'load':deckPlayer=p;$('#deck-title').textContent=`Load deck · ${pl.name}`;$('#deck-text').value='';$('#deck-error').textContent='';openDialog('deck-dialog');break;case'browse':browse(p,b.dataset.z);break;case'ready':change(`${pl.name} untapped their field.`,()=>pl.field.forEach(c=>c.rested=false));break;case'token':openTokenPicker(p);break;case'mulligan':openMulligan(p);break;}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.card')){e.preventDefault();e.target.click();}});
document.addEventListener('dragstart',e=>{if(e.target.closest('[data-live-stat],.tap-toggle,.destroy-toggle')){e.preventDefault();return;}hideTooltip();const c=e.target.closest('[data-card]');if(c){if(isConcealed(Number(c.dataset.p),c.dataset.source)){e.preventDefault();return;}e.dataTransfer.setData('application/json',JSON.stringify({p:Number(c.dataset.p),id:c.dataset.card}));e.dataTransfer.effectAllowed='move';}});
document.addEventListener('dragover',e=>{const z=e.target.closest('[data-zone]');if(z){e.preventDefault();z.classList.add('drop-over');}});
document.addEventListener('dragleave',e=>e.target.closest('[data-zone]')?.classList.remove('drop-over'));
document.addEventListener('dragend',()=>document.querySelectorAll('.drop-over').forEach(z=>z.classList.remove('drop-over')));
document.addEventListener('drop',e=>{
 const z=e.target.closest('[data-zone]');if(!z)return;e.preventDefault();z.classList.remove('drop-over');
 try{
  const d=JSON.parse(e.dataTransfer.getData('application/json'));if(Number(z.dataset.p)!==d.p){alert('Move cards within their owner’s side.');return;}
  const target=e.target.closest('[data-card]'),source=locate(d.p,d.id);
  if(z.dataset.zone==='field'&&target&&target.dataset.card!==d.id){
   if(source&&isEquipment(source.c)){equipCard(d.p,target.dataset.card,d.id);return;}
   if(source?.z==='evolve'){placeEvolution(d.p,target.dataset.card,d.id);return;}
   if(source?.z==='field'){stackFieldCard(d.p,d.id,target.dataset.card);return;}
  }
  if(zones.includes(z.dataset.zone))move(d.p,d.id,z.dataset.zone);
 }catch(error){console.warn('Card drop could not be completed',error);}
});
function parseDeck(text){
 let rows=[];
 if(text.trim().startsWith('[')&&!/^\[(main|evolve)\]/i.test(text.trim())){
  rows=JSON.parse(text);
  if(!Array.isArray(rows))throw Error('JSON must be an array.');
 }else{
  let zone='main';
  // Exported lists may use literal backslashes as line separators.
  for(const line of text.split(/\\|\r\n?|\n/)){
   const l=line.trim();
   if(!l||l.startsWith('#'))continue;
   const heading=l.match(/^(?:\[(main|evolve)\]|(main\s+deck|(?:evo|evolve)\s+deck))\s*:?$/i);
   if(heading){zone=/^main/i.test(heading[1]||heading[2])?'main':'evolve';continue;}
   const m=l.match(/^(\d+)\s*[x×]?\s+(.+)$/i);
   if(!m)throw Error(`Expected quantity and name: ${l}`);
   rows.push({count:Number(m[1]),name:m[2],zone});
  }
 }
 const out={deck:[],evolve:[]};
 for(const r of rows){
  if(!r||typeof r.name!=='string'||!r.name.trim()||!Number.isInteger(r.count)||r.count<1||r.count>100||!['main','evolve'].includes(r.zone||'main'))throw Error('Each card needs a name, count (1–100), and main/evolve zone.');
  if(r.text!==undefined&&(typeof r.text!=='string'||r.text.length>20000))throw Error('Card text must be a string of up to 20,000 characters.');
  if(r.cardId!==undefined&&(typeof r.cardId!=='string'||r.cardId.length>100))throw Error('cardId must be a printing/reference ID.');
  for(let n=0;n<r.count;n++){const c={...card(r.name.trim(),r.zone==='evolve'?'evolve':'deck'),image:'',...(r.cardId?{refId:r.cardId}:{}),...(r.text?{text:r.text}:{})};const image=safeImage(r.image||'');if(image)runtimeArtOverrides.set(c.id,image);out[r.zone==='evolve'?'evolve':'deck'].push(c);}
 }
 if(!out.deck.length||out.deck.length>200||out.evolve.length>100)throw Error('Enter 1–200 main cards and up to 100 evolve cards. Table limits only; verify Standard deck construction yourself.');
 return out;
}
document.addEventListener('pointerover',e=>{const el=e.target.closest('[data-card]');if(el){if(!el.contains(e.relatedTarget))showTooltip(el);}else if(e.target.closest('#card-tooltip'))clearTimeout(hoverTimer);});
document.addEventListener('pointerout',e=>{if(!e.target.closest('[data-card],#card-tooltip'))return;if(e.relatedTarget?.closest?.('[data-card],#card-tooltip'))return;if(!inspectedCard)hoverTimer=setTimeout(()=>hideTooltip(),180);});
document.addEventListener('focusin',e=>{const el=e.target.closest('[data-card]');if(el)showTooltip(el);});
document.addEventListener('focusout',e=>{if(!inspectedCard&&e.target.closest('[data-card]')&&!e.relatedTarget?.closest?.('#card-tooltip'))hideTooltip();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTooltip();});
document.addEventListener('close',e=>{if($('#card-tooltip').parentElement===e.target)hideTooltip();},true);
document.addEventListener('scroll',e=>{if(!e.target.closest?.('#card-tooltip'))hideTooltip();},true);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#card-tooltip'))hideTooltip();});
$('#view-player').onchange=e=>{if(globalThis.LAN?.active)return;const p=Number(e.target.value);if(![0,1].includes(p))return;viewPlayer=p;inspectedCard=null;saveView();render();};
$('#show-hands').onchange=e=>{if(globalThis.LAN?.active)return;showBothHands=e.target.checked;inspectedCard=null;saveView();render();};
$('#token-search').oninput=renderTokenPicker;
$('#linked-art').onchange=e=>{linkedArtEnabled=e.target.checked;hideTooltip();render();};
$('#retry-art').onclick=()=>{failedArtURLs.clear();render();};
document.addEventListener('change',e=>{if(e.target.matches('[data-live-stat]'))commitLiveStatInput(e.target);});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-live-stat]')){e.preventDefault();commitLiveStatInput(e.target);e.target.blur();}});
$('#equipment-search').oninput=renderEquipmentPicker;
$('#equipment-list').onclick=e=>{const b=e.target.closest('[data-equipment-choice]');if(!b)return;equipmentChoice=b.dataset.equipmentChoice;renderEquipmentPicker();};
$('#equipment-form').onsubmit=e=>{e.preventDefault();if(!equipmentContext)return;try{const {p,id,mode}=equipmentContext;equipCard(p,mode==='target'?equipmentChoice:id,mode==='target'?id:equipmentChoice);$('#equipment-dialog').close();$('#card-dialog').close();}catch(error){$('#equipment-error').textContent=error.message;}};
$('#open-library').onclick=openLibrary;
for(const selector of ['#library-search','#library-type','#library-class'])$(selector).oninput=()=>{libraryLimit=60;renderLibrary();};
$('#library-more').onclick=()=>{libraryLimit+=60;renderLibrary();};
$('#library-results').onclick=e=>{const b=e.target.closest('[data-library-card]');if(!b)return;libraryChoice=b.dataset.libraryCard;renderLibrary();};
$('#library-form').onsubmit=e=>{e.preventDefault();const ref=cardLibrary.cards.find(c=>c.id===libraryChoice);if(!ref)return;const p=Number($('#library-player').value),z=$('#library-destination').value;if(![0,1].includes(p)||!zones.includes(z))return;change(`${state.players[p].name} added ${ref.name} from the library.`,()=>state.players[p][z].push({...card(ref.name,ref.home),refId:ref.id,...(ref.token?{isToken:true,tokenRef:ref.id}:{})}));$('#library-message').textContent=`Added ${ref.name} to ${labels[z]}.`;};
$('#mulligan-order').onclick=e=>{const b=e.target.closest('[data-reorder]');if(!b||b.disabled)return;const index=Number(b.dataset.reorder),direction=Number(b.dataset.direction);reorderMulligan(index,direction);const list=$('#mulligan-order'),next=list.querySelector(`[data-reorder="${index+direction}"][data-direction="${direction}"]`);if(next&&!next.disabled)next.focus({preventScroll:true});else list.querySelector(`[data-reorder="${index+direction}"][data-direction="${-direction}"]`)?.focus({preventScroll:true});};
$('#mulligan-form').onsubmit=e=>{e.preventDefault();if(mulliganPlayer===null)return;try{mulliganHand(mulliganPlayer,mulliganOrder);$('#mulligan-dialog').close();mulliganPlayer=null;mulliganOrder=[];}catch(error){$('#mulligan-error').textContent=error.message;}};
$('#reset-all').onclick=()=>openResetDialog('both');
$('#reset-scope').onchange=updateResetSummary;
$('#reset-form').onsubmit=e=>{e.preventDefault();resetPlayers($('#reset-scope').value);$('#reset-dialog').close();};
$('#evolution-search').oninput=renderEvolutionPicker;
$('#evolution-list').onclick=e=>{const b=e.target.closest('[data-evolution-choice]');if(!b||!evolutionTarget)return;evolutionChoice=b.dataset.evolutionChoice;const list=$('#evolution-list'),scroll=list.scrollTop;renderEvolutionPicker();list.scrollTop=scroll;list.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});};
$('#evolution-form').onsubmit=e=>{e.preventDefault();if(!evolutionTarget)return;try{placeEvolution(evolutionTarget.p,evolutionTarget.id,evolutionChoice);$('#evolution-dialog').close();$('#card-dialog').close();}catch(error){$('#evolution-error').textContent=error.message;}};
$('#token-kind').onchange=()=>{selectedToken=null;renderTokenPicker();};
$('#token-list').onclick=e=>{const b=e.target.closest('[data-token-pick]');if(!b||!tokenById.has(b.dataset.tokenPick))return;const list=$('#token-list'),scroll=list.scrollTop;selectedToken=b.dataset.tokenPick;const t=tokenById.get(selectedToken);$('#token-destination').value=/^(Spell|Crest)/.test(t.cardType)?'ex':'field';renderTokenPicker();list.scrollTop=scroll;list.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});};
$('#token-form').onsubmit=e=>{e.preventDefault();try{addTokens(tokenPlayer,selectedToken,Number($('#token-quantity').value),$('#token-destination').value);$('#token-error').textContent='';$('#token-dialog').close();}catch(error){$('#token-error').textContent=error.message;}};
$('#text-form').onsubmit=e=>{e.preventDefault();if(!textTarget)return;const f=locate(textTarget.p,textTarget.id);if(!f)return;const text=$('#rules-text').value.trim(),name=normalizedName(f.c.name);change('Updated rules text for '+f.c.name+'.',()=>{for(const p of state.players)for(const z of zones)for(const c of p[z])if(normalizedName(c.name)===name){if(text)c.text=text;else delete c.text;}});$('#text-dialog').close();cardMenu(textTarget.p,textTarget.id);};
let lookupGeneration=0;
function lookupStatus(message,busy=false){$('#lookup-notice').hidden=false;$('#lookup-status').textContent=message;$('#retry-lookup').disabled=busy;}
function missingDetails(cards){const unique=new Map();for(const c of cards){if(c.masked||cardLibrary?.find(c))continue;const home=c.home==='evolve'?'evolve':'deck',identity=[normalizedName(c.name),home,c.refId||''].join('|');if(!unique.has(identity))unique.set(identity,{name:c.name,home,...(c.refId?{refId:c.refId}:{})});}return [...unique.values()];}
async function lookupImportedDetails(cards){
 const generation=++lookupGeneration;
 await cardLibrary?.ready;
 if(generation!==lookupGeneration)return;
 const missing=missingDetails(cards);if(!missing.length){if(generation===lookupGeneration)$('#lookup-notice').hidden=true;return;}
 lookupStatus('Deck loaded. Looking up '+missing.length+' missing card definition(s)…',true);
 try{
  if(!globalThis.CardLookup)throw Error('Automatic lookup is unavailable in this build. Your deck is still playable.');
  let found=0,unresolved=[],saved=true;
  for(let offset=0;offset<missing.length;offset+=300){
   const data=await CardLookup.fetchDetails(missing.slice(offset,offset+300));
   const previous=cardLibrary.packs.find(p=>p.id==='automatic-card-details'),merged=new Map((previous?.cards||[]).map(c=>[c.id,c]));
   for(const c of data.cards)merged.set(c.id,c);
   if(data.cards.length){const pack=cardLibrary.putPack({...data,cards:[...merged.values()]});saved=(await cardLibrary.savePack(pack))&&saved;syncLibraryTokens(pack.cards,true);found+=data.cards.length;}
   unresolved.push(...missingDetails(missing.slice(offset,offset+300)));
  }
  render();
  if(generation===lookupGeneration)lookupStatus('Loaded '+found+' card definition(s). '+(unresolved.length?unresolved.length+' unresolved: '+unresolved.slice(0,5).map(c=>c.name).join(', ')+(unresolved.length>5?'…':'')+'. The source may not have these cards yet, or a printing ID may be needed.':'All imported card names now have library details.')+(saved?'':' New details are session-only because local storage is unavailable.'));
 }catch(error){if(generation===lookupGeneration)lookupStatus('Deck loaded. '+error.message);}
}
$('#retry-lookup').onclick=()=>{void lookupImportedDetails(state.players.flatMap(p=>zones.flatMap(z=>p[z])));};
$('#dismiss-lookup').onclick=()=>{$('#lookup-notice').hidden=true;};
$('#deck-form').onsubmit=async e=>{e.preventDefault();try{const decks=parseDeck($('#deck-text').value);await change(`${state.players[deckPlayer].name} loaded ${decks.deck.length} main and ${decks.evolve.length} evolve cards.`,()=>{const previous=state.players[deckPlayer];state.players[deckPlayer]={...player(deckPlayer),...decks,turnsStarted:previous.turnsStarted,pp:previous.pp,max:previous.max};});$('#deck-dialog').close();globalThis.LAN?.showSetup?.();await lookupImportedDetails([...decks.deck,...decks.evolve]);}catch(err){$('#deck-error').textContent=err.message;}};
$('#undo').onclick=()=>{if(globalThis.LAN?.active){LAN.command('undo');return;}if(history.length){const activeBefore=state.active;state=JSON.parse(history.pop());if(state.active!==activeBefore){viewPlayer=state.active;inspectedCard=null;saveView();}render();persist();}};
$('#pass').onclick=()=>{if(globalThis.LAN?.active){LAN.command('pass');return;}change(`Turn started for Player ${2-state.active}; their field was untapped and PP refilled.`,()=>{state.active=1-state.active;state.turn++;startPlayerTurn(state,state.active);viewPlayer=state.active;inspectedCard=null;saveView();});};
$('#end-game').onclick=()=>openDialog('end-game-dialog');
$('#rematch').onclick=startRematch;
$('#new-game').onclick=startBlankGame;
$('#help').onclick=()=>openDialog('help-dialog');
$('#reset').onclick=()=>{if(confirm('Start a fresh table? Export first if you want to keep this game.'))change('Started a new table.',()=>state=fresh());};
$('#save').onclick=()=>{const url=URL.createObjectURL(new Blob([serializeGame(2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`evolve-game-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('#import').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>5e6)throw Error('Game file exceeds 5 MB.');const s=validate(JSON.parse(await f.text()));change('Imported saved game.',()=>state=s);}catch(err){alert(`Could not import: ${err.message}`);}e.target.value='';};
render();
if(cardLibrary)cardLibrary.ready.then(()=>{syncLibraryTokens();for(const pack of cardLibrary.packs.filter(p=>p.id!=='english-catalog'))syncLibraryTokens(pack.cards,true);render();});

$('#destroy-grave').onclick=()=>finishDestroy('graveyard');
$('#destroy-banish').onclick=()=>finishDestroy('banished');
