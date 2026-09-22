'use strict';
const fs=require('node:fs');
const path=require('node:path');
const POVOLENE=Object.freeze(['SERPER_KEY','PLACES_KEY']);
// Read only the two supported local search credentials. Never interpolate values in errors.
function nactiVyhledavaciKlice(profile, environment=process.env) {
 let config={};
 try {
  const raw=fs.readFileSync(path.join(profile,'search-keys.json'),'utf8');
  config=JSON.parse(raw.replace(/^\uFEFF/,''));
  if(!config || Array.isArray(config) || typeof config!=='object') throw new Error('Invalid object');
 }catch(error){
  if(error.code!=='ENOENT') throw new Error('Mistni search-keys.json nelze nacist. Spust znovu windows/nastav-vyhledavani.ps1.');
 }
 for(const key of POVOLENE) {
  if(!environment[key] && typeof config[key]==='string' && config[key].trim()) environment[key]=config[key].trim();
 }
 return Object.fromEntries(POVOLENE.map(key=>[key,!!environment[key]]));
}
module.exports={nactiVyhledavaciKlice};
