'use strict';
globalThis.CardLookup={
 async fetchDetails(cards){
  if(!globalThis.location||location.protocol!=='http:'||(location.hostname!=='127.0.0.1'&&!globalThis.LAN?.active))throw Error('Automatic lookup needs the local launcher. Extract the source ZIP and run Start Beyond Evolved.cmd. Your imported cards are ready to play.');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),35000);
  try{
   const response=await fetch('/api/card-details',{method:'POST',headers:{'Content-Type':'application/json',...(globalThis.LAN?.active?{'X-LAN-Token':LAN.token}:{})},body:JSON.stringify({cards}),signal:controller.signal,credentials:'omit'});
   if(!response.ok){let reason='Card source unavailable.';try{reason=(await response.json()).error||reason;}catch{}throw Error(reason);}
   const data=await response.json();
   globalThis.CardLibrary.validatePack(data);
   return data;
  }catch(error){if(error.name==='AbortError')throw Error('Card lookup timed out. Your deck is still playable; retry later.');throw error;}
  finally{clearTimeout(timer);}
 }
};
