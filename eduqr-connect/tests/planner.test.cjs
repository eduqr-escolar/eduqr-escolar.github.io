const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom'),root=path.join(__dirname,'..');
const now=Date.parse('2026-12-22T12:00:00Z'),clock=class extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
const c={routeId:'route',label:'1ª Série B',subject:'Sociologia',school:'Teste',lessons:{startedAt:now,checkedAt:now,total:0,pages:{1:[]}},calendar:{checkedAt:now,days:{'2026-12-14':'regular'},periods:[{number:1,start:'2026-02-10',end:'2026-04-23'},{number:2,start:'2026-04-24',end:'2026-07-23'},{number:3,start:'2026-07-24',end:'2026-10-05'},{number:4,start:'2026-10-06',end:'2026-12-18'}]}};
const session={eduqrWorkspace:{schema:2,year:2026,scope:'teacher-scope',classes:{c},contexts:{route:'c'},diagnostic:{},lastScan:now}},local={eduqrPlans:[{id:'legacy'}],eduqrSchedules:[{id:'schedule'}]};
const dom=new JSDOM(fs.readFileSync(path.join(root,'planner.html'),'utf8'),{url:'chrome-extension://test/planner.html?siageTab=7',runScripts:'outside-only'}),w=dom.window,$=id=>w.document.getElementById(id);
w.Date=clock;w.TextDecoder=TextDecoder;w.TextEncoder=TextEncoder;w.confirm=()=>true;Object.defineProperty(w,'crypto',{value:crypto.webcrypto});
const clone=x=>JSON.parse(JSON.stringify(x)),storage=obj=>({get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,clone(obj[k]??null)])),set:async data=>Object.assign(obj,clone(data))});
let formScope='teacher-scope',formRoute='route',filled=[],messages=[];
w.chrome={storage:{session:storage(session),local:storage(local)},tabs:{get:async()=>({id:7,url:'https://professor.see.pb.gov.br/diario/minhas-turmas/listagem-turmas/turma/route/registro-aula/cadastrar'})},runtime:{sendMessage:async m=>{messages.push(m);return {job:null};}},scripting:{executeScript:async args=>{
 assert.equal(args.target.tabId,7);
 if(args.files)return [{result:{screen:'lesson-form',year:2026,scope:formScope,context:{id:formRoute}}}];
 filled.push(args.args[0]);return [{result:{ok:true,reason:'Conteúdo preparado. Salvamento manual.'}}];
}}};
const tick=()=>new Promise(r=>setTimeout(r,10));
for(const file of ['vendor/fflate.js','core.js','batch.js','pagination.js','prefill.js','lesson-import.js','sheet-link.js','planner.js'])w.eval(fs.readFileSync(path.join(root,file),'utf8')+(file==='planner.js'?'\nwindow.plannerTest=source=>eval(source);':''));
(async()=>{
 await tick();assert.equal($('class').options.length,2);
 const file={name:'Teste.csv',size:200,text:async()=>'DATA,DIA,AULAS,MODO DE AULA,TIPO DE AULA,Objetos de Conhecimento,METODOLOGIA,OBSERVAÇÕES,REGISTRADO\n14/12/2026,seg.,2,Aula,Avulso,Conteúdo,Aula dialogada,,FALSE'};
 Object.defineProperty($('file'),'files',{value:[file]});await $('file').onchange();assert.equal($('sheet').options.length,1);
 $('class').value='c';await $('associate').onclick();assert.equal(local.eduqrLessonImports.length,1);assert.equal(local.eduqrLessonImports[0].rows[0].quantity,2);
 const review=()=>$('rows').querySelector('button');review().click();assert.match($('preview').textContent,/Quantidade de aulas \(controle pessoal\): 2/);
 await $('fill').onclick();assert.equal(filled.length,0);assert.match($('notice').textContent,/Confirme a revisão/);
 $('confirmed').checked=true;formScope='other';await $('fill').onclick();assert.equal(filled.length,0);assert.match($('notice').textContent,/conta ou o ano/);
 formScope='teacher-scope';formRoute='wrong';await $('fill').onclick();assert.equal(filled.length,0);assert.match($('notice').textContent,/outra turma/);
 formRoute='route';await $('fill').onclick();assert.equal(filled.length,1);assert.equal(filled[0].content,'Conteúdo');assert.equal(filled[0].method,'Aula dialogada');assert.equal(filled[0].periodLabel,'4º Período');
 assert.ok(local.eduqrLessonImports[0].rows[0].preparedAt);assert.match($('rows').textContent,/consulte novamente/);assert.equal(review(),null);
 c.lessons.pages[1]=[{date:'2026-12-14'}];c.lessons.total=1;c.lessons.checkedAt=now+1;await w.plannerTest('load()');w.plannerTest('classes();');$('class').value='c';w.plannerTest('render()');assert.match($('rows').textContent,/Já registrada no SIAGE/);assert.equal(review(),null);
 assert.deepEqual(local.eduqrPlans,[{id:'legacy'}]);assert.deepEqual(local.eduqrSchedules,[{id:'schedule'}]);
 assert.ok(!messages.some(m=>String(m.type).includes('ATTENDANCE')));
 assert.equal($('confirmed').checked,false);
 // Online import requests optional access only on a click, previews before replacing,
 // remembers the source, and preserves the existing save/repeat controls.
 let permissions=0,requests=0,allow=false,networkFailure=false,tabName='Turma Online',onlineContent='Conteúdo atualizado';
 w.chrome.permissions={request:async options=>{permissions++;assert.deepEqual(Array.from(options.origins),['https://docs.google.com/*','https://*.googleusercontent.com/*']);return allow;}};
 const id='abcdefghijklmnopqrstuvwxyz1234567890';
 const zip=()=>{
  const enc=s=>new TextEncoder().encode(s);
  const xml='<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>DATA</t></is></c><c r="C1" t="inlineStr"><is><t>AULAS</t></is></c><c r="F1" t="inlineStr"><is><t>Objetos de Conhecimento</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>14/12/2026</t></is></c><c r="C2"><v>2</v></c><c r="F2" t="inlineStr"><is><t>'+onlineContent+'</t></is></c></row></sheetData></worksheet>';
  return w.fflate.zipSync({'xl/workbook.xml':enc('<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+tabName+'" r:id="r1"/></sheets></workbook>'),'xl/_rels/workbook.xml.rels':enc('<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>'),'xl/worksheets/sheet1.xml':enc(xml)});
 };
 w.fetch=async(url,options)=>{requests++;assert.equal(url,'https://docs.google.com/spreadsheets/d/'+id+'/export?format=xlsx');assert.equal(options.credentials,'omit');return {ok:!networkFailure,status:networkFailure?403:200,url:'https://doc-00-2c-sheets.googleusercontent.com/export/xlsx',headers:new Headers({'content-type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),arrayBuffer:async()=>zip().buffer};};
 assert.equal(permissions,0);assert.equal(requests,0);const beforeOnline=JSON.stringify(local.eduqrLessonImports);
 $('sheetLink').value='https://docs.google.com/spreadsheets/d/'+id+'/edit#gid=1';
 await $('importLink').onclick();assert.equal(permissions,1);assert.equal(requests,0);assert.equal(JSON.stringify(local.eduqrLessonImports),beforeOnline);
 allow=true;await $('importLink').onclick();assert.equal(requests,1);assert.equal(JSON.stringify(local.eduqrLessonImports),beforeOnline);assert.match($('incomingRows').textContent,/Conteúdo atualizado/);
 w.confirm=()=>false;await $('associate').onclick();assert.equal(JSON.stringify(local.eduqrLessonImports),beforeOnline);
 w.confirm=()=>true;await $('associate').onclick();assert.equal(local.eduqrLessonImports[0].source.kind,'google');assert.equal(local.eduqrLessonImports[0].rows[0].content,'Conteúdo atualizado');assert.ok(local.eduqrLessonImports[0].rows[0].preparedAt);assert.equal($('refreshLink').disabled,false);
 const savedOnline=JSON.stringify(local.eduqrLessonImports);onlineContent='Alteração posterior';$('sheetLink').value='https://evil.example';await $('refreshLink').onclick();assert.equal(JSON.stringify(local.eduqrLessonImports),savedOnline);assert.match($('incomingSummary').textContent,/1 alteradas/);
 networkFailure=true;await $('refreshLink').onclick();assert.equal(JSON.stringify(local.eduqrLessonImports),savedOnline);assert.equal($('associate').disabled,true);assert.match($('notice').textContent,/anterior não foi alterado/);
 networkFailure=false;tabName='Aba renomeada';await $('refreshLink').onclick();assert.equal($('sheet').value,'');assert.equal($('associate').disabled,true);await $('associate').onclick();assert.equal(JSON.stringify(local.eduqrLessonImports),savedOnline);
 $('sheet').value='0';$('sheet').onchange();assert.equal($('associate').disabled,false);
 local.eduqrLessonImports[0].id='another-window';await $('associate').onclick();assert.equal(local.eduqrLessonImports[0].id,'another-window');assert.match($('notice').textContent,/Outra janela/);
 console.log('PASS: file import, class association, quantity review, teacher confirmation, wrong account/class rejection, draft preparation, repeat blocking, official reread and legacy-data preservation.');
 console.log('PASS: online import permission/refusal, preview, cancellation, saved-link update, failed/renamed-sheet updates, concurrency and prepared-history preservation.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>dom.window.close());
