const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const root=path.join(__dirname,'..'),C=require('../core.js'),now=Date.parse('2026-12-22T12:00:00Z');
const clock=class extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
const list='/diario/minhas-turmas/listagem-turmas/turma/route/registro-aula',head='<a>Ano Letivo: 2026 - TESTE</a>',context='<h4>Ensino Médio - 1ª Série B</h4><div><strong>Componente Curricular:</strong> Sociologia</div>';
const portal=new JSDOM('',{url:'https://professor.see.pb.gov.br'+list,runScripts:'outside-only'}),p=portal.window;p.Element.prototype.getClientRects=()=>[{width:20,height:20}];
const records=['2026-12-14'];let saves=0;
function showList(){p.history.replaceState({},'',list);p.document.body.innerHTML=head+context+'<table><thead><tr>'+['Data','Período','Modo de Aula','Tipo de Aula','Ações'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+records.map(d=>'<tr><td>'+C.display(d)+'</td><td>4º Período</td><td>Aula</td><td>Avulso</td><td>Visualizar</td></tr>').join('')+'</tbody></table><p>Exibindo '+records.length+' de '+records.length+' registros</p><a id="new" href="'+list+'/registrar">Registrar aula</a>';p.document.getElementById('new').onclick=e=>{e.preventDefault();showForm();};}
function showForm(){p.history.replaceState({},'',list+'/registrar');p.document.body.innerHTML=head+'<form><input placeholder="dd/mm/aaaa"><select><option value="4">4º Período</option></select><input type="radio" id="option-AULA" checked><input type="radio" id="option-AVULSO" checked><textarea id="textarea-objetosConhecimento"></textarea><textarea id="observacoes"></textarea><select id="method"><option value="">Selecione</option><option value="dialogada">Aula dialogada</option></select><button type="submit">Salvar</button></form>';p.document.querySelector('form').onsubmit=e=>{e.preventDefault();const d=p.document.querySelector('input[placeholder]').value;records.push(d.split('/').reverse().join('-'));saves++;showList();};}
showList();
const scan=()=>JSON.parse(JSON.stringify(p.eval(fs.readFileSync(path.join(root,'scanner.js'),'utf8'))));
const initial=scan(),{ws,classId}=C.merge(null,initial,now);
ws.classes[classId].calendar={checkedAt:now,days:{'2026-12-14':'regular','2026-12-16':'regular','2026-12-17':'regular'},periods:[{number:1,start:'2026-02-10',end:'2026-04-23'},{number:2,start:'2026-04-24',end:'2026-07-23'},{number:3,start:'2026-07-24',end:'2026-10-05'},{number:4,start:'2026-10-06',end:'2026-12-18'}]};
const row=date=>({line:Number(date.slice(-2)),date,content:'Conteúdo '+date,mode:'Aula',type:'Avulso',method:'Aula dialogada',observations:'',errors:[]});
const doc={id:'test',year:2026,scope:ws.scope,classId,sheet:'Turma',rows:['2026-12-14','2026-12-16','2026-12-17'].map(row)};
const local={eduqrLessonImports:[doc]},session={eduqrWorkspace:ws};
const clone=x=>JSON.parse(JSON.stringify(x)),storage=obj=>({get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,clone(obj[k]??null)])),set:async data=>Object.assign(obj,clone(data))});
const ui=new JSDOM(fs.readFileSync(path.join(root,'planner.html'),'utf8'),{url:'chrome-extension://test/planner.html?siageTab=7',runScripts:'outside-only'}),w=ui.window,$=id=>w.document.getElementById(id);w.Date=clock;
let available=true;Object.defineProperty(w.navigator,'locks',{value:{request:async(name,options,fn)=>{assert.equal(options.ifAvailable,true);return fn(available?{}:null);}}});
w.chrome={storage:{session:storage(session),local:storage(local)},runtime:{sendMessage:async()=>({job:null})},tabs:{get:async()=>({id:7,url:p.location.href})},scripting:{executeScript:async args=>{
 if(args.files)return [{result:scan()}];
 const fn=p.eval('('+args.func.toString()+')');const result=await fn(clone(args.args[0]));return [{result:clone(result)}];
}}};
for(const file of ['core.js','batch.js','pagination.js','prefill.js','lesson-import.js','sheet-link.js','automation.js','automation-controls.js','planner.js'])w.eval(fs.readFileSync(path.join(root,file),'utf8'));
(async()=>{
 await new Promise(r=>setTimeout(r,10));$('class').value=classId;$('class').onchange();
 await $('autoStart').onclick();assert.equal(saves,0);assert.match($('notice').textContent,/autorização/);
 $('autoConsent').checked=true;available=false;await $('autoStart').onclick();assert.equal(saves,0);assert.match($('notice').textContent,/outra janela/);
 available=true;await $('autoStart').onclick();assert.equal(saves,2,$('notice').textContent+' | '+$('autoProgress').textContent);assert.deepEqual(records,['2026-12-14','2026-12-16','2026-12-17']);assert.match($('autoProgress').textContent,/2 registradas · 1 já existentes/);assert.equal($('autoStart').disabled,false);assert.equal($('autoStop').disabled,true);
 const journal=Object.values(local.eduqrAutoJournal)[0];assert.equal(journal['2026-12-16'].status,'registered');assert.equal(journal['2026-12-17'].status,'registered');assert.match($('rows').textContent,/Já registrada no SIAGE/);
 $('autoConsent').checked=true;await $('autoStart').onclick();assert.equal(saves,2);assert.match($('autoProgress').textContent,/0 registradas · 3 já existentes/);
 console.log('PASS: full planner + real DOM scanner/fill/save simulation; review authorization, cross-window exclusion, two sequential official saves, reread, durable journal, refreshed table and no duplicates on rerun.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{ui.window.close();portal.window.close();});
