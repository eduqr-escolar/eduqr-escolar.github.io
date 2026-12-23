const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),G=require('../grade-input.js');
const root=path.join(__dirname,'..');
const paste='Estudante\tNota 1\tRec. 1\tNota 2\tRec. 2\tNota 3\tRec. 3\tRec. global\n  ANA   LÚCIA \t0\t\t8,5\t\t\t\t9\nBruno Silva\t11';
let rows=G.parse(paste);assert.equal(rows[0].key,'ana lucia');assert.equal(rows[0].values[0],0);assert.equal(rows[0].values[2],8.5);assert(rows[1].errors.length);assert.equal(G.parse('Nome;Rec. global;Nota 2\nAna Lucia;7,0;8')[0].values[6],7);
assert.throws(()=>G.parse('Nome\tMédia\nAna Lucia\t8'));assert.deepEqual(G.parse('Estudante\tAvaliação 1\tRecuperação 1\tMédia\nAna Lucia\t0\t8,5\t9,9')[0].values,[0,8.5,null,null,null,null,null]);assert.throws(()=>G.parse('Nome\tNota 1\tNota 1\nAna Lucia\t8\t9'));assert.throws(()=>G.parse(''));
const students=[{index:0,name:'Bruno Silva',values:Array(7).fill('')},{index:1,name:'Ana Lucia',values:['8,0','','','','','','']}];
let plan=G.plan(rows,students);assert.equal(plan.actions.length,2);assert(plan.results[0].conflicts===1);plan=G.plan(rows,students,true);assert.equal(plan.actions.length,3);assert.equal(plan.actions[0].index,1);
assert.equal(G.plan(G.parse('Ana Lucia\t8\nAna Lúcia\t9'),students,true).actions.length,0);assert.equal(G.plan(G.parse('Ana Lucia\t8'),[students[1],students[1]]).actions.length,0);assert.equal(G.plan(G.parse('Outra Pessoa\t8'),students).actions.length,0);
const portal=new JSDOM('',{url:'https://professor.see.pb.gov.br/diario/minhas-turmas/listagem-turmas/turma/teste/novo-registro-avaliacoes/editar/4',runScripts:'outside-only'}),p=portal.window;
p.Element.prototype.getClientRects=function(){return this.closest('[hidden]')?[]:[{width:20,height:20}]};p.eval(fs.readFileSync(path.join(root,'grade-page.js'),'utf8'));
let submits=0,clicks=0,events=0;
function render(layout='div'){
 const row=(name,values)=>layout==='table'?'<tr><td>'+name+'</td>'+values.map(v=>'<td><label>NOTA</label><input value="'+v+'"></td>').join('')+'<td><input value="8,0" disabled></td></tr>':'<div class="student-row"><div>'+name+'</div><div class="fields">'+values.map(v=>'<label>NOTA<input value="'+v+'"></label>').join('')+'<input value="8,0" readonly></div></div>';
 p.document.body.innerHTML='<h1>Ano 2026 · Professor Teste · Turma 1º B</h1><select id="period"><option>4º período</option><option>3º período</option></select><h2>ESTUDANTES · 1ª UNIDADE · 2ª UNIDADE · 3ª UNIDADE · REC GLOBAL · MÉDIA DO PERÍODO</h2><form>'+(layout==='table'?'<table><tbody>':'')+row('Bruno Silva',Array(7).fill(''))+row('Ana Lucia',['8,0','','','','','',''])+(layout==='table'?'</tbody></table>':'')+'<button>Salvar</button></form>';
 p.document.querySelector('form').onsubmit=e=>{e.preventDefault();submits++};p.document.querySelector('button').onclick=e=>{e.preventDefault();clicks++};p.document.body.addEventListener('input',()=>events++);
}
for(const layout of ['div','table']){
 render(layout);const scan=p.eduqrGradePage({mode:'read'});assert(scan.ok,scan.reason);assert.equal(scan.students.length,2);assert.equal(scan.students[1].name,'Ana Lucia');
 const plan=G.plan(G.parse('Ana Lúcia\t0\t\t8,5\t\t\t\t9\nBruno Silva\t6'),scan.students,true);
 const applied=p.eduqrGradePage({mode:'fill',signature:scan.signature,actions:plan.actions});assert(applied.ok,applied.reason);assert.equal(applied.filled,4);assert.equal(p.document.querySelectorAll('input')[8].value,'0,0');assert.equal(p.document.querySelectorAll('input')[15].value,'8,0');
 const repeat=p.eduqrGradePage({mode:'fill',signature:scan.signature,actions:plan.actions});assert(!repeat.ok);assert.equal(submits,0);assert.equal(clicks,0);
}
render();let scan=p.eduqrGradePage({mode:'read'}),actions=G.plan(G.parse('Ana Lucia\t7'),scan.students,true).actions;
p.document.querySelector('select').value='3º período';assert(!p.eduqrGradePage({mode:'fill',signature:scan.signature,actions}).ok);
render();scan=p.eduqrGradePage({mode:'read'});actions=G.plan(G.parse('Ana Lucia\t7'),scan.students,true).actions;p.document.querySelectorAll('input')[8].value='9,0';assert(!p.eduqrGradePage({mode:'fill',signature:scan.signature,actions}).ok);
render();scan=p.eduqrGradePage({mode:'read'});actions=[{index:0,name:'Bruno Silva',column:7,value:8,before:'8,0'}];assert(!p.eduqrGradePage({mode:'fill',signature:scan.signature,actions}).ok);
p.document.body.insertAdjacentHTML('beforeend','<div role="dialog">Senha<input type="password"></div>');assert(!p.eduqrGradePage({mode:'read'}).ok);
render();p.history.replaceState({},'','/auth');assert(!p.eduqrGradePage({mode:'read'}).ok);
assert(events>=8);portal.window.close();console.log('PASS: parsing, accents, ordering, zero/blank, invalid grades, duplicate/missing names, conflicts, div/table row mapping, period/edit guards, average preservation, no submits/clicks and repeat blocking.');
(async()=>{
 const ui=new JSDOM(fs.readFileSync(path.join(root,'grades.html'),'utf8'),{url:'chrome-extension://test/grades.html?siageTab=7',runScripts:'outside-only'}),w=ui.window,d=w.document;let fills=0;
 w.chrome={tabs:{get:async()=>({url:'https://professor.see.pb.gov.br/diario/test'})},scripting:{executeScript:async({args})=>{const request=args[0];if(request.mode==='read')return [{result:{ok:true,signature:'reviewed-screen',students}}];fills++;assert.equal(request.signature,'reviewed-screen');assert.equal(request.actions[0].index,0);return [{result:{ok:true,filled:1,reason:'Notas preenchidas no formulário. Confira e salve manualmente no SIAGE.'}}];}}};
 for(const file of ['grade-input.js','grade-page.js','grades.js'])w.eval(fs.readFileSync(path.join(root,file),'utf8'));
 d.getElementById('gradePaste').value='Bruno Silva\t0';await d.getElementById('gradeCheck').onclick();assert.equal(d.getElementById('gradeFill').disabled,false);assert(d.getElementById('gradeCount').textContent.includes('1 reconhecido'));
 d.getElementById('gradeOverwrite').checked=true;d.getElementById('gradeOverwrite').onchange();assert.equal(d.getElementById('gradeFill').disabled,true);await d.getElementById('gradeCheck').onclick();await d.getElementById('gradeFill').onclick();assert.equal(fills,1);assert.equal(d.getElementById('gradeFill').disabled,true);assert(d.getElementById('gradeNotice').textContent.includes('manualmente'));
 d.getElementById('gradePaste').value='Outro Nome\t8';d.getElementById('gradePaste').oninput();assert.equal(d.getElementById('gradeRows').children.length,0);d.getElementById('gradeClear').onclick();assert.equal(d.getElementById('gradePaste').value,'');assert.equal(d.getElementById('gradeOverwrite').checked,false);
 ui.window.close();console.log('PASS: notes UI check/fill, zero grade, source-row order, substitution invalidation, single fill and manual save message.');
})().catch(error=>{console.error(error);process.exitCode=1});
// EduQR bimonthly Excel clipboard headers; averages must never become recovery grades.
for(const count of [1,2,3]){
 const header=['Estudante',...Array.from({length:count},(_,i)=>['Avaliação '+(i+1),'Recuperação '+(i+1)]).flat(),'Média'];
 const pairs=[[0,6.5],[8,null],[9.5,10]].slice(0,count),values=['Ana Lucia',...pairs.flat(),'9,9'];
 const parsed=G.parse(header.join('\t')+'\n'+values.map(v=>v===null?'':v).join('\t'))[0];
 assert.equal(parsed.errors.length,0);assert.deepEqual(parsed.values,pairs.flat().concat(Array(7-count*2).fill(null)));assert.equal(parsed.values[6],null);
}
assert.deepEqual(G.parse('Estudante\tMédia\tRecuperação 3\tAvaliação 3\nAna Lucia\tERRO IGNORADO\t0\t8,5')[0].values,[null,null,null,null,8.5,0,null]);
assert.deepEqual(G.parse('Nome;Nota 1;Rec. global;Média\nAna Lucia;7;8;9')[0].values,[7,null,null,null,null,null,8]);
assert.throws(()=>G.parse('Estudante\tAvaliação 1\tNota 1\nAna Lucia\t8\t9'));
assert.throws(()=>G.parse('Estudante\tAvaliação 1\tMédia\tMédia\nAna Lucia\t8\t8\t8'));
assert.throws(()=>G.parse('Estudante\t1º bimestre\t2º bimestre\nAna Lucia\t8\t9'),/planilha anual/);
assert.throws(()=>G.parse('Estudante\tAvaliação 4\nAna Lucia\t8'));
console.log('PASS: Excel headers, reordered/ignored mean, global recovery isolation, duplicate columns, unsupported assessment and annual export rejection.');
