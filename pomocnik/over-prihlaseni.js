'use strict';
const {Klient,adresarProfilu}=require('./klient');
const {zamkniProfil}=require('./zamek');
(async()=>{
 const account=String(process.env.POMOCNIK_UCET||'');
 if(!/^[a-z0-9_]{1,40}$/.test(account)) throw new Error('Neplatne POMOCNIK_UCET.');
 const waitFlag=process.argv.indexOf('--wait-profile-ms');
 const waitMs=waitFlag>=0 ? Number(process.argv[waitFlag+1]) : 0;
 const odemkni=await zamkniProfil(adresarProfilu(),{waitMs});
 try {
 const client=new Klient(process.env.POMOCNIK_URL,process.env.POMOCNIK_KLIC);
 if(!await client.prihlasTokenem()){process.exitCode=3;return;}
 await client.rpc('li_bind_account',{account_key:account});
 console.log('Relace a vlastnictvi schranky overeny.');
 } finally {await odemkni();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
