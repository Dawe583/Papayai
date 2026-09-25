'use strict';
const {Prohlizec}=require('./prohlizec');
const path=require('node:path');
const {adresarProfilu}=require('./klient');
const {zamkniProfil}=require('./zamek');
(async()=>{
 const ucet=String(process.env.POMOCNIK_UCET||'');
 if (!/^[a-z0-9_]{1,40}$/.test(ucet)) throw new Error('Nejdrive nastav POMOCNIK_UCET na ID schranky z Papayai.');
 console.log('Prihlaseni pro schranku '+ucet+'. Over, ze prihlaseny LinkedIn profil patri teto schrance.');
 const odemkni=await zamkniProfil(adresarProfilu());
 try {
 const p=new Prohlizec(path.join(adresarProfilu(),'prohlizec',ucet),true);
 await p.otevri();
 await p.stranka.goto('https://www.linkedin.com/login');
 console.log('Prihlas se rucne. Potom zavri prohlizec; profil zustane jen na tomto PC.');
 await new Promise(resolve=>p.prohlizec.on('close',resolve));
 } finally {await odemkni();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
