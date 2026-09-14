'use strict';
const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const group=(process.argv.find(arg=>arg.startsWith('--group='))||'').slice(8);
const output=path.resolve('test-results',group);fs.mkdirSync(output,{recursive:true});
const env={...process.env,ETALON_OUT:output,PYTHONUTF8:'1'};
let failures=0;
function run(command,args,name) {
  console.log(`Running ${name}`);
  const result=spawnSync(command,args,{env,encoding:'utf8',maxBuffer:32*1024*1024,timeout:20*60*1000});
  fs.writeFileSync(path.join(output,name+'.log'),(result.stdout||'')+(result.stderr||'')+(result.error?result.error.stack:''));
  if(result.status!==0){failures++;console.error(`${name} failed; see ${path.relative(process.cwd(),path.join(output,name+'.log'))}`);}
  else console.log(`${name} passed`);
}
function hash(file){return fs.existsSync(file)?crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'):'';}
const generated=['index.html','nahled/index.html','sw.js'];
const before=generated.map(hash);
if(!process.argv.includes('--no-build'))run(process.execPath,['scripts/build.cjs'],'build');
if(generated.some((file,i)=>hash(file)!==before[i])){failures++;console.error('Generated outputs were stale. Run npm run build and include the outputs.');}
const gates=process.argv.includes('--gates');
const groups={gallery:['check.js'],flow:['projdi.js'],layout:['stul.js','shoda.js'],components:['skeu-test.js','grafy-test.js','soucastky-test.js','vzhled-test.js','shoda-test.js'],surface:['mezery.js','kompozice.js','pretek.js'],collectors:[]};
if(group && !Object.hasOwn(groups,group))throw new Error('Unknown test group: '+group);
const files=gates?(group?groups[group]:Object.values(groups).flat()):
  ['sklad-nasucho.js','reliability-nasucho.js','jobs-db-test.cjs','seo-sites-nasucho.js','reliability-browser.cjs'];
for(const file of files)run(process.execPath,['preview/'+file,...(file==='shoda.js'?['--prisne']:[])],file.replace(/\.(js|cjs)$/,''));
if(gates && (!group || group==='layout')){
  run(process.execPath,['preview/shoda.js','--prisne','--skeu'],'shoda-skeu');
}
if(gates && (!group || group==='collectors')){
  for(const file of ['lovec/nasucho.js','tym/nasucho.js','seo/nasucho.js','seo/ui-nasucho.js'])run(process.execPath,[file],file.replace(/[/.]/g,'-'));
  const python=process.env.PYTHON || (process.platform==='win32'?'python':'python3');
  for(const file of ['ios/Papayai/nasucho.py','ios/Papayai/store.py'])run(python,[file],path.basename(file,'.py'));
}
fs.writeFileSync(path.join(output,'result.json'),JSON.stringify({failures,group:group||'all'},null,2));
process.exitCode=failures?1:0;
