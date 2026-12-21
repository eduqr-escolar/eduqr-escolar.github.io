const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),H=require('../connect/history.js'),C=require('../connect/core.js');
(async()=>{
 const p=C.validate(require('../connect/exemplo-ficticio.json'));const owner='prof-a',m=new Map();let clicks=0,allowed=true,fail=false,valid=true,prompt='';
 const localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('Sem espaço');m.set(k,v)}};
 const ctx={ConnectHistory:H,localStorage,crypto:globalThis.crypto,navigator:{locks:{request:async(_,fn)=>fn()}},confirm:message=>{prompt=message;return allowed},URL:{createObjectURL:()=> 'blob:teste',revokeObjectURL:()=>{}},Blob,document:{createElement:()=>({click:()=>clicks++,remove:()=>{}}),body:{append:()=>{}},getElementById:()=>null},setTimeout:fn=>fn(),Date};
 const run=vm.runInNewContext(fs.readFileSync(require.resolve('../connect/download.js'),'utf8')+'\nconnectPrepareDownload;',ctx),args={p,owner,filename:'teste.json',message:'Preparar?',isCurrent:()=>valid};
 assert.equal((await run(args)).repeated,0);assert.equal(clicks,1);assert.equal(H.load(localStorage,owner).events.length,1);
 allowed=false;assert.equal((await run(args)).cancelled,true);assert.ok(prompt.includes('3 registro(s)'));assert.equal(clicks,1);
 allowed=true;valid=false;await assert.rejects(()=>run(args));assert.equal(clicks,1);
 valid=true;fail=true;await assert.rejects(()=>run(args));assert.equal(clicks,1);
 fail=false;assert.equal((await run(args)).repeated,3);assert.equal(clicks,2);assert.equal(H.load(localStorage,owner).events[1].status,'prepared');
 console.log('13 verificações da ação de preparação aprovadas.');
})().catch(e=>{console.error(e);process.exitCode=1});
