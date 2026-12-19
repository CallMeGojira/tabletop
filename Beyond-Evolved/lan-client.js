'use strict';
globalThis.LAN=(()=>{
 let active=false,seat=0,token='',revision=0,busy=false,online=true,canUndo=false,guestJoined=false,credentials=null,pollTimer=null,generation=0,phase='lobby',readiness=[false,false],starter=0,present=[false,false],noticeType='';
 const storageKey='beyond-evolved-lan-seat',controllers=new Set();
 function stale(g){return g!==generation;}
 function notice(message,type='action'){noticeType=type;$('#lan-status').textContent=message;$('#lan-status').hidden=!message;$('#lan-alert-text').textContent=message;$('#lan-notice').hidden=!message;}
 function savedSeat(){try{return JSON.parse(localStorage.getItem(storageKey)||sessionStorage.getItem(storageKey)||'null');}catch{return null;}}
 function remember(data){credentials={token:data.token,roomId:data.roomId,joinCode:data.joinCode,joinUrls:data.joinUrls||[],recoveryKey:data.recoveryKey||'',paused:data.paused===true};token=credentials.token||'';try{const text=JSON.stringify(credentials);localStorage.setItem(storageKey,text);sessionStorage.setItem(storageKey,text);}catch{}}
 function nextConnection(){generation++;clearTimeout(pollTimer);for(const c of controllers)c.abort();controllers.clear();busy=false;return generation;}
 async function request(path,data,g=generation){
  if(stale(g))throw Object.assign(Error('Old connection'),{name:'StaleConnection'});
  const controller=new AbortController();controllers.add(controller);const timer=setTimeout(()=>controller.abort(),35000);
  try{
   const response=await fetch(path,{method:data===undefined?'GET':'POST',headers:{...(data===undefined?{}:{'Content-Type':'application/json'}),...(token?{'X-LAN-Token':token}:{})},...(data===undefined?{}:{body:JSON.stringify(data)}),signal:controller.signal,cache:'no-store'});
   const result=await response.json();
   if(stale(g))throw Object.assign(Error('Old connection'),{name:'StaleConnection'});
   if(!response.ok)throw Object.assign(Error(result.error||'The host could not complete that request.'),{status:response.status,view:result.view});
   return result;
  }catch(error){if(stale(g))throw Object.assign(Error('Old connection'),{name:'StaleConnection'});if(error.name==='AbortError')throw Error('Waiting for the host. Keep the launcher running and check your network.');throw error;}
  finally{clearTimeout(timer);controllers.delete(controller);}
 }
 function decorate(){
  if(!active)return;
  const locked=busy||!online,lobby=phase==='lobby';
  $('#view-player').disabled=true;$('#show-hands').disabled=true;$('#show-hands').checked=false;$('#view-player').value=String(seat);
  setConnectionButton((lobby?'LAN Setup':'LAN')+' · Player '+(seat+1));
  $('#view-notice').textContent=(online?'LAN · ':'Reconnecting · ')+(seat===0?'Host':'Guest')+' · '+(guestJoined?'2 seats':'waiting for guest');
  $('#undo').disabled=locked||!canUndo;$('#pass').disabled=locked||lobby||state.active!==seat;
  if(lobby)$('#turn').textContent='Match setup · Player '+(starter+1)+' goes first';
  for(const id of ['save','import','reset'])$('#'+id).disabled=true;
  for(const id of ['rematch','new-game','reset-all'])$('#'+id).disabled=locked||seat!==0;
  for(const button of document.querySelectorAll('button[data-p]')){
   const own=Number(button.dataset.p)===seat,publicPile=button.dataset.action==='browse'&&!['deck','hand'].includes(button.dataset.z);
   if(!own)button.disabled=!publicPile;
   else if(button.dataset.counter||button.hasAttribute('data-tap-card')||button.hasAttribute('data-destroy-card')||['draw','shuffle','token','mulligan','ready'].includes(button.dataset.action))button.disabled=locked||lobby;
   else if(['load','reset-player'].includes(button.dataset.action))button.disabled=locked||(lobby&&readiness[seat]);
  }
  for(const input of document.querySelectorAll('[data-live-stat]'))input.disabled=Number(input.dataset.statOwner)!==seat||locked||lobby;
  for(const card of document.querySelectorAll('.card[data-p]'))card.draggable=Number(card.dataset.p)===seat&&!locked&&!lobby;
  $('#library-player').value=String(seat);$('#library-player').disabled=true;if(lobby||locked)$('#library-add').disabled=true;
  $('#lan-leave').hidden=false;$('#lan-host').hidden=true;$('#lan-recover-host').hidden=true;$('#lan-join-form').hidden=true;
  $('#lan-room-details').textContent=credentials?.joinCode?'Room code: '+credentials.joinCode+(seat===0?'\nGuest address: '+(credentials.joinUrls||[]).join(' or '):''):'';
  $('#lan-personal-key').hidden=seat!==1;$('#lan-recovery-key').textContent=seat===1?credentials?.recoveryKey||'':'';
  $('#lan-lobby').hidden=!lobby;
  for(let p=0;p<2;p++)$('#lan-player-'+p+'-status').textContent='Player '+(p+1)+' · '+state.players[p].deck.length+' main / '+state.players[p].evolve.length+' evolve · '+(readiness[p]?'Ready':'Not ready')+(present[p]?'':' · disconnected');
  $('#lan-first-player').value=String(starter);$('#lan-first-player').disabled=locked||seat!==0||!lobby;
  $('#lan-ready').textContent=readiness[seat]?'Not ready':'Ready';$('#lan-ready').disabled=locked||!lobby||state.players[seat].deck.length===0;
  $('#lan-load-deck').disabled=locked||readiness[seat];$('#lan-start').hidden=seat!==0;$('#lan-start').disabled=locked||!lobby||!guestJoined||!readiness.every(Boolean)||!present.every(Boolean);
 }
 function showSetup(){if(active&&phase==='lobby'&&!document.querySelector('dialog[open]')?.open)openDialog('lan-dialog');}
 function apply(view,g=generation){
  if(stale(g)||(active&&credentials?.roomId&&view.roomId!==credentials.roomId)||(active&&view.revision<revision))return false;
  const changed=!active||revision!==view.revision,previousPhase=phase;
  active=true;seat=view.seat;revision=view.revision;canUndo=view.canUndo;guestJoined=view.guestJoined;online=true;phase=view.phase||'playing';readiness=view.ready||[false,false];starter=view.startingPlayer??0;present=view.present||[true,true];
  if(credentials&&(view.joinUrls||view.recoveryKey))remember({...credentials,...(view.joinUrls?{joinUrls:view.joinUrls}:{}),...(view.recoveryKey?{recoveryKey:view.recoveryKey}:{})});
  if(changed){hideTooltip(false);state=validate(view.game);history=[];viewPlayer=seat;showBothHands=false;for(let p=0;p<2;p++)for(const z of zones)for(const c of state.players[p][z]){const url=safeImage(c.lanArt||'');if(url)runtimeArtOverrides.set(c.id,url);}render();}
  if(noticeType==='connection')notice('');decorate();
  if(previousPhase==='lobby'&&phase==='playing')$('#lan-dialog').close();else showSetup();return true;
 }
 function playerForServer(p){
  const result=JSON.parse(JSON.stringify(p));
  for(const z of zones)for(const c of result[z]){c.home=inferHome(c,z);c.image='';const info=cardInfo(c),copy={};for(const key of ['name','cardType','text','class','trait','number','source','cost','attack','defense'])if(info[key]!==undefined)copy[key]=String(info[key]);if(Array.isArray(info.faces))copy.faces=info.faces.slice(0,8).map(face=>Object.fromEntries(['name','text','cardType','trait','cost','attack','defense'].map(key=>[key,String(face[key]??'')])));if(copy.source)copy.source=safeImage(copy.source);c.lanInfo=copy;const art=artURLFor(c);if(art)c.lanArt=art;}
  return result;
 }
 async function sendAction(action,player,extra={}){
  if(!active||!online){notice('Reconnect to the host before taking an action.');return false;}
  if(busy){notice('An action is still being sent. Try again when it completes.');return false;}
  const g=generation;busy=true;decorate();
  try{const view=await request('/api/lan/action',{action,revision,...extra,...(player?{player}:{})},g);if(stale(g))return false;apply(view,g);notice('');return true;}
  catch(error){if(stale(g))return false;if(error.view)apply(error.view,g);notice(error.message);try{apply(await request('/api/lan/state',undefined,g),g);}catch{if(!stale(g))online=false;}return false;}
  finally{if(!stale(g)){busy=false;decorate();}}
 }
 function update(message,fn){
  if(busy||!online){notice('Wait for the current action or connection before trying again.');return Promise.resolve(false);}
  const before=JSON.parse(JSON.stringify(state));let player;
  try{fn();player=playerForServer(state.players[seat]);}catch(error){state=before;render();notice(error.message);return Promise.resolve(false);}
  state=before;viewPlayer=seat;showBothHands=false;render();return sendAction('update',player);
 }
 async function poll(g){
  if(stale(g)||!active)return;
  try{if(!busy)apply(await request('/api/lan/state',undefined,g),g);}
  catch(error){if(stale(g))return;online=false;notice(error.status===401?'This seat needs to reconnect. Open LAN to resume or enter your personal recovery key.':'Connection to host interrupted. Your match is saved; retrying…','connection');decorate();if(error.status===401)return;}
  if(!stale(g)&&active)pollTimer=setTimeout(()=>poll(g),1000);
 }
 function connected(result,g){if(stale(g))return;remember({...result,paused:false});apply(result.view,g);if(phase==='playing')$('#lan-dialog').close();clearTimeout(pollTimer);void poll(g);}
 async function connect(path,data){const g=nextConnection();active=false;token='';try{connected(await request(path,data,g),g);return !stale(g)&&active;}catch(error){if(!stale(g))notice(error.message);return false;}}
 async function restore(saved){
  const g=nextConnection();active=false;remember({...saved,paused:false});
  try{const view=await request('/api/lan/state',undefined,g);connected({...credentials,view},g);return true;}
  catch(error){if(stale(g))return false;if(error.status===401&&saved.recoveryKey&&saved.joinCode){try{connected(await request('/api/lan/rejoin',{code:saved.joinCode,recoveryKey:saved.recoveryKey},g),g);return true;}catch(second){if(!stale(g))notice(second.message);}}if(!stale(g)){token='';notice('The saved seat could not reconnect. Resume the host or enter the room code and your personal recovery key.');}return false;}
 }
 async function join(){const recoveryKey=$('#lan-key').value.trim();return connect(recoveryKey?'/api/lan/rejoin':'/api/lan/join',{code:$('#lan-code').value.trim(),...(recoveryKey?{recoveryKey}:{})});}
 function leave(){
  if(credentials)remember({...credentials,paused:true});nextConnection();active=false;token='';credentials=null;online=true;
  $('#lan-dialog').close();$('#view-player').disabled=false;$('#show-hands').disabled=false;
  for(const id of ['save','import','reset','rematch','new-game','reset-all'])$('#'+id).disabled=false;
  $('#library-player').disabled=false;$('#pass').disabled=false;viewPlayer=0;showBothHands=false;inspectedCard=null;notice('');
  try{const saved=localStorage.getItem(key);state=saved?validate(JSON.parse(saved)):fresh();}catch{state=fresh();}render();
 }
 async function open(){
  if(!active||!online){const saved=savedSeat();if(saved)await restore(saved);}
  openDialog('lan-dialog');$('#lan-host').hidden=active;$('#lan-recover-host').hidden=true;$('#lan-join-form').hidden=active;$('#lan-leave').hidden=!active;$('#lan-lobby').hidden=!active||phase!=='lobby';$('#lan-personal-key').hidden=!active||seat!==1;
  if(active){decorate();return;}
  try{const info=await request('/api/lan/info');$('#lan-host').disabled=!info.enabled||!info.canHost||info.roomExists;$('#lan-recover-host').hidden=!info.canHost||!info.roomExists;$('#lan-join').disabled=!info.enabled;notice(info.canHost&&info.roomExists?'A saved or running match is available. Resume the host seat to continue.':info.enabled?'Load decks, mark Ready, then the host starts the match.':'Run Host LAN Game.cmd to enable LAN play.');}
  catch{notice('Run Host LAN Game.cmd to host. Your opponent opens the LAN address shown by the launcher.');$('#lan-host').disabled=true;$('#lan-join').disabled=true;}
 }
 function loadOwnDeck(){deckPlayer=seat;$('#deck-title').textContent='Load deck · Player '+(seat+1);$('#deck-text').value='';$('#deck-error').textContent='';$('#lan-dialog').close();openDialog('deck-dialog');}
 async function init(){
  $('#lan-play').onclick=open;$('#lan-host').onclick=()=>connect('/api/lan/host',{});$('#lan-recover-host').onclick=()=>connect('/api/lan/recover-host',{});$('#lan-leave').onclick=leave;$('#lan-dismiss').onclick=()=>notice('');
  $('#lan-join-form').onsubmit=async e=>{e.preventDefault();await join();};$('#lan-load-deck').onclick=loadOwnDeck;
  $('#lan-ready').onclick=()=>sendAction('ready',null,{ready:!readiness[seat]});$('#lan-first-player').onchange=e=>sendAction('set-first',null,{first:Number(e.target.value)});$('#lan-start').onclick=()=>sendAction('start');
  if(globalThis.location?.protocol!=='http:')return;
  const saved=savedSeat();if(saved&&!saved.paused&&await restore(saved))return;
  try{const info=await request('/api/lan/info');if(info.enabled&&(location.hostname!=='127.0.0.1'||new URLSearchParams(location.search).has('lan')))void open();}catch{}
 }
 const ready=init();
 return {ready,get active(){return active},get seat(){return seat},get token(){return token},get waiting(){return active&&phase==='lobby'},update,command(action,extra){return sendAction(action,null,extra)},decorate,open,showSetup};
})();
