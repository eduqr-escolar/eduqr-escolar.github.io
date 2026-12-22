const assert=require('node:assert/strict');const fs=require('node:fs');const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const C=require('../core.js');
const root=require('node:path').join(__dirname,'../');
const html=fs.readFileSync(root+'popup.html','utf8');
const dom=new JSDOM(html,{url:'https://extension.test/popup.html',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window;const year=Number(C.today().slice(0,4));let dataS={},dataL={},autoMode=false,autoPage=2;
const read=(obj,keys)=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,obj[k]]));
w.chrome={storage:{session:{get:async k=>read(dataS,k),set:async x=>Object.assign(dataS,x),remove:async k=>[...k].forEach(x=>delete dataS[x])},local:{get:async k=>read(dataL,k),set:async x=>Object.assign(dataL,x)}},tabs:{query:async()=>[{url:'https://professor.see.pb.gov.br/diario',id:1}],create:async()=>{}},scripting:{executeScript:async args=>{
 if(!autoMode)return [{result:{year,login:false,diagnostic:{turmas:true,logout:true},screen:'classes',classes:[{school:'Escola Teste',label:'1ª Série A',subject:'Sociologia',weekly:2}]}}];
 if(args.func){autoPage=args.args[0].to;return [{result:{ok:true,to:autoPage}}]}
 return [{result:{year,scope:null,path:'/diario/minhas-turmas/listagem-turmas',login:false,diagnostic:{turmas:true},screen:'classes',classList:{page:autoPage,total:13,filtered:false},classes:Array.from({length:autoPage===1?10:3},(_,i)=>({school:'Escola Teste',label:'Turma '+((autoPage-1)*10+i+1),subject:'Sociologia',weekly:2}))}}];
}}};
w.eval(fs.readFileSync(root+'core.js','utf8'));w.eval(fs.readFileSync(root+'batch.js','utf8'));w.eval(fs.readFileSync(root+'pagination.js','utf8'));w.eval(fs.readFileSync(root+'popup.js','utf8'));
const $=id=>w.document.getElementById(id);const delay=()=>new Promise(r=>setTimeout(r,20));
(async()=>{await delay();$('scan').click();await delay();assert.equal($('classCount').textContent,'1');
 const select=$('scheduleClass');select.value=select.options[1].value;$('scheduleForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await delay();assert.equal(dataL.eduqrSchedules.length,1);
 $('scheduleForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await delay();assert.equal(dataL.eduqrSchedules.length,1);
 $('draftClass').value=$('draftClass').options[1].value;$('content').value='Conteúdo de teste';$('draftDate').value=C.today();$('savePlan').click();await delay();assert.equal(dataL.eduqrPlans.length,1);assert.equal(dataL.eduqrPlans[0].method,'Aula dialogada');
 $('draftForm').dispatchEvent(new w.Event('submit',{cancelable:true}));await delay();assert.ok($('draftText').textContent.includes('Aula dialogada'));assert.ok($('draftText').textContent.includes('Conteúdo de teste'));
 $('reset').click();await delay();assert.equal($('classCount').textContent,'0');assert.equal(dataL.eduqrSchedules.length,1);assert.equal(dataL.eduqrPlans.length,1);
 autoMode=true;$('scanAll').click();
 for(let i=0;i<100&&$('scanAll').disabled;i++)await delay();
 assert.equal($('batchTitle').textContent,'Consulta concluída');assert.equal($('batchCount').textContent,'13/13');assert.equal($('classCount').textContent,'13');assert.equal(autoPage,2);
 console.log('PASS: popup, importação, horário, duplicidade de horário, planejamento e rascunho local.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>dom.window.close());
