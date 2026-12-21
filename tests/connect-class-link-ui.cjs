const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),L=require('../connect/class-links'),V=require('../connect/class-link-verify'),I=require('../connect/siage-inspect');
const node=()=>({textContent:'',disabled:false,value:'',checked:false,files:[]});
const elements={classLinkFile:node(),classLinkConsent:node(),verifyClassLink:node(),classLinkStatus:node(),classLinkDesc:node(),clearClassLink:node()};
let injections=0,queries=0,url='https://professor.see.pb.gov.br/diario/minhas-turmas/listagem-turmas/turma/11111111-2222-3333-4444-555555555555',result={version:1,state:'route-match',writeEnabled:false};
const entry={year:2027,confirmed:true,local:{className:'Turma teste',subject:'Sociologia'},remote:{classId:'11111111-2222-3333-4444-555555555555',school:'Escola de teste',stage:'Ensino Médio',className:'Turma teste A',shift:'Integral',subject:'Sociologia',structure:'Formação Geral',semester:'anual'}};
const text=JSON.stringify(L.exportLink(entry)),context={document:{getElementById:id=>elements[id]},ConnectClassLinks:L,ConnectClassLinkVerify:V,ConnectSiageInspect:I,chrome:{tabs:{query:async()=>{queries++;return [{id:1,url}]}},scripting:{executeScript:async opts=>{injections++;assert.equal(opts.target.tabId,1);assert.equal(opts.func,V.comparePage);assert.equal(opts.args[0],entry.remote.classId);assert.equal(opts.args[1],2027);return [{result}]}}}};
vm.runInNewContext(fs.readFileSync(require.resolve('../connect/class-link-verify-ui'),'utf8'),context);
(async()=>{
 const e=elements;
 assert.equal(e.classLinkFile.disabled,true);assert.equal(e.verifyClassLink.disabled,true);assert.equal(queries,0);
 e.classLinkConsent.checked=true;e.classLinkConsent.onchange();assert.equal(e.classLinkFile.disabled,false);
 e.classLinkFile.files=[{size:text.length,text:async()=>text}];await e.classLinkFile.onchange();assert.equal(e.verifyClassLink.disabled,false);assert.match(e.classLinkDesc.textContent,/Escola de teste/);assert.equal(injections,0);
 await e.verifyClassLink.onclick();assert.equal(injections,1);assert.match(e.classLinkStatus.textContent,/Nenhum lançamento autorizado/);
 result={version:1,state:'class-mismatch',writeEnabled:false};await e.verifyClassLink.onclick();assert.match(e.classLinkStatus.textContent,/bloqueada/);
 url='https://example.com/';await e.verifyClassLink.onclick();assert.equal(injections,2);
 e.clearClassLink.onclick();assert.equal(e.classLinkFile.disabled,true);assert.equal(e.verifyClassLink.disabled,true);assert.equal(e.classLinkDesc.textContent,'');
 console.log('Conferência da extensão: teste de interação com Chrome simulado aprovado.');
})().catch(e=>{console.error(e);process.exitCode=1});
