'use strict';
const fs=require('node:fs');
const path=require('node:path');
async function main(){
 const flag=process.argv.indexOf('--config');
 if(flag<0 || !process.argv[flag+1]) throw new Error('Chybi --config s cestou k mistni konfiguraci.');
 const config=JSON.parse(fs.readFileSync(process.argv[flag+1],'utf8').replace(/^\uFEFF/,''));
 if(config.Version!==1 || !/^[a-z0-9_]{1,40}$/.test(config.Ucet) || typeof config.Live!=='boolean') throw new Error('Neplatna konfigurace pomocnika.');
 if(config.Discovery!==undefined && typeof config.Discovery!=='boolean') throw new Error('Neplatny rezim vyhledavani.');
 if(config.Live && config.Discovery) throw new Error('Vyhledavani bez odesilani nelze kombinovat se zivym rezimem.');
 if(!['chromium','msedge','chrome'].includes(config.Browser)) throw new Error('Neplatny prohlizec.');
 const helper=path.resolve(__dirname,'..');
 if(path.resolve(config.PomocnikDir).toLowerCase()!==helper.toLowerCase()) throw new Error('Konfigurace patri jine instalaci pomocnika.');
 process.env.POMOCNIK_URL=String(config.Url||'');
 process.env.POMOCNIK_KLIC=String(config.Klic||'');
 process.env.POMOCNIK_UCET=config.Ucet;
 process.env.POMOCNIK_BROWSER=config.Browser==='chromium'?'':config.Browser;
 process.env.POMOCNIK_PROFIL=config.ProfileDir || path.join(helper,'profil');
 delete process.env.POMOCNIK_EMAIL;
 delete process.env.POMOCNIK_HESLO;
 process.chdir(helper);
 process.argv=process.argv.filter(v=>v!=='--live' && v!=='--discover');
 if(config.Live) process.argv.push('--live');
 else if(config.Discovery) process.argv.push('--discover');
 // Same process, no shell or spawned Node child: stopping the task stops the worker.
 await require('../smycka').hlavni();
}
if(require.main===module) main().catch(e=>{console.error('POMOCNIK: '+e.message);process.exit(1);});
module.exports={main};
