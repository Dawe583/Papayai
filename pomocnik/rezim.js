'use strict';
function vyberRezim(argv) {
 const live=argv.includes('--live'), discovery=argv.includes('--discover');
 if(live && discovery) throw new Error('Vyber jen --discover (vyhledavani) nebo --live (odesilani).');
 return Object.freeze({name:live?'live':discovery?'discovery':'preview',send:live,hunt:false});
}
function popisRezimu(mode,hunting=false) {
 if(mode.name==='discovery') return 'vyhledavani bezi v Papayai, tento pomocnik neodesila';
 return mode.send ? 'zivy rezim' : 'nahled, nic se neodesila';
}
// Single dispatch point makes discovery independent from all browser/queue execution.
async function vykonejKolo(mode, operations) {
 await operations.presence();
 if(mode.hunt) operations.hunt(); // starts a guarded background job; heartbeat stays responsive
 if(!mode.send) { await operations.preview(); return; }
 await operations.send();
 await operations.maintenance();
}
module.exports={vyberRezim,popisRezimu,vykonejKolo};
