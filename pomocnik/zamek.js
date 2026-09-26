'use strict';
const net=require('node:net');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
// OS-owned loopback listener: unlike PID files it disappears on a forced process stop.
// The profile directory is the lock scope: it holds that account's token, so two
// workers in one profile would fight over one session. install-helper.ps1 gives
// every account its own profil\<ucet>, so three accounts run as three profiles.
async function zamkniProfil(directory,{waitMs=0}={}) {
  if(!Number.isInteger(waitMs)||waitMs<0||waitMs>30000) throw new Error('Neplatna doba cekani na zamek profilu.');
  fs.mkdirSync(directory,{recursive:true});
  let canonical=fs.realpathSync(directory);
  if(process.platform==='win32') canonical=canonical.toLowerCase();
  const digest=createHash('sha256').update(path.normalize(canonical)).digest();
  const port=49152 + digest.readUInt16BE(0)%16384;
  const deadline=Date.now()+waitMs;
  for(;;) {
    const server=net.createServer(socket=>socket.destroy());
    try {
      await new Promise((resolve,reject)=>{
        server.once('error',reject);
        server.listen({host:'127.0.0.1',port,exclusive:true},resolve);
      });
      server.unref();
      return ()=>new Promise(resolve=>server.close(resolve));
    } catch(error) {
      if(error.code==='EADDRINUSE' && Date.now()<deadline) {
        // Stop-ScheduledTask can return while its Node process is still terminating.
        // Only installation preflight opts into waiting; ordinary workers fail immediately.
        await new Promise(resolve=>setTimeout(resolve,Math.min(100,Math.max(1,deadline-Date.now()))));
        continue;
      }
      throw new Error(error.code==='EADDRINUSE'
        ? 'Tento profil uz pouziva jiny pomocnik nebo prihlaseni (zamek '+port+'). Nejdrive ukoncete jeho proces.'
        : 'Profil nelze zamknout: '+error.message);
    }
  }
}
module.exports={zamkniProfil};
