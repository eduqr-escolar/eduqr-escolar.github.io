const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const S=require('../pedagogical-summary.js');
const R=vm.runInNewContext(read('grade-rules.js')+'\nGradeRules');
const block=(...notes)=>({count:notes.length,ex:notes.map(n=>Array.isArray(n)?{n:n[0],r:n[1]}:{n,r:null})});
const students=[{id:'a',nome:'Ana',turma:'1ª Série A'},{id:'b',nome:'Bia',turma:'1ª Série A'},{id:'c',nome:'Caio',turma:'1ª Série A'},{id:'d',nome:'Davi',turma:'1ª Série B'},{id:'e',nome:'Eva',turma:'1ª Série B'},{id:'f',nome:'Fábio',turma:'2ª Série A'},{id:'g',nome:'Gabi',turma:'3ª Série A'}];
const grades=[{student_id:'a',draft:{1:block(4,5,6),2:block(8,8,8)}},{student_id:'b',draft:{1:block([4,8],6,6),2:block(3,5,4)}},{student_id:'c',draft:{1:block(null,null,null)},published:{1:block(2,2,2)}},{student_id:'d',draft:{1:block(0,null,null)}},{student_id:'e',draft:{1:block(5.99,6,6)}},{student_id:'f',draft:{1:block(2,2,2)}},{student_id:'outside',draft:{1:block(1,1,1)}}];
const original=JSON.stringify({students,grades});
{
 const current=S.gradeAlerts(students,grades,'1',2027,R);
 assert.deepEqual(current.get('1ª Série A'),{total:3,evaluated:2,below:[{id:'a',name:'Ana',mean:5}]});
 assert.deepEqual(current.get('1ª Série B'),{total:2,evaluated:2,below:[{id:'d',name:'Davi',mean:0}]});
 assert.deepEqual(current.get('3ª Série A'),{total:1,evaluated:0,below:[]});
 const legacy=S.gradeAlerts(students,grades,'1',2026,R);assert.equal(legacy.get('1ª Série B').evaluated,1);assert.equal(legacy.get('1ª Série B').below.length,0);
 assert.deepEqual(S.gradeAlerts(students,grades,'2',2027,R).get('1ª Série A').below,[{id:'b',name:'Bia',mean:4}]);
 assert.equal(JSON.stringify({students,grades}),original);
}
function mockClient({failure=false,ownerChanged=false,delay=false}={}){
 const calls=[],pending=[];let auths=0;
 const client={auth:{getUser:async()=>({data:{user:{id:ownerChanged&&++auths>1?'other':'teacher'}}})},from(table){assert.equal(table,'eduqr_grades');const filters={};return {select(fields){assert.equal(fields,'student_id,draft');return this},eq(k,v){filters[k]=v;return this},in(k,ids){assert.equal(k,'student_id');calls.push({filters,ids});const r={data:grades.filter(x=>ids.includes(x.student_id)),error:failure?new Error('offline'):null};return delay?new Promise(resolve=>pending.push(()=>resolve(r))):Promise.resolve(r)}}}};return {client,calls,pending};
}
(async()=>{
 const mock=mockClient();await S.readGradeAlerts(mock.client,'teacher',students,'Sociologia','1',2027,R);assert.deepEqual(mock.calls[0].filters,{owner:'teacher',year:2027,subject:'Sociologia'});assert.deepEqual(mock.calls[0].ids,students.map(s=>s.id));
 const many=Array.from({length:205},(_,i)=>({id:'id'+i,turma:'A',nome:'Aluno'}));await S.readGradeAlerts(mock.client,'teacher',many,'Sociologia','1',2027,R);assert.deepEqual(mock.calls.slice(1).map(x=>x.ids.length),[100,100,5]);
 await assert.rejects(S.readGradeAlerts(mockClient({ownerChanged:true}).client,'teacher',students,'Sociologia','1',2027,R),/Sessão alterada/);
 await assert.rejects(S.readGradeAlerts(mockClient({failure:true}).client,'teacher',students,'Sociologia','1',2027,R),/offline/);
 const dom=new JSDOM('<div id="view"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window,d=w.document,$=id=>d.getElementById(id);
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 const uiMock=mockClient({delay:true});w.client=uiMock.client;w.user={id:'teacher'};w.db={};w.page='Painel';w.uiPrefs={};w.panelFilters={period:'1',subject:'Sociologia'};w.$=$;w.eduqrMenuIcon=()=>'<svg></svg>';w.schoolRoster=()=>students;w.schoolActivities=()=>[];
 w.EduQRClasses={list:()=>['1ª Série A','1ª Série B','2ª Série A','3ª Série A','3ª Série B'],subject:(db,owner,cls)=>cls==='2ª Série A'?'Geografia':''};w.EduQRSubjects={configure(el,owner,value){el.replaceChildren(new w.Option('Selecione',''),new w.Option('Sociologia','Sociologia'),new w.Option('Geografia','Geografia'));el.value=value}};w.SchoolCalendar={date:()=> '2027-03-01'};
 w.eval(read('grade-rules.js')+'\n'+read('pedagogical-summary.js'));
 $('view').innerHTML=w.summaryMarkup();w.refreshPedagogicalSummary();
 assert.equal(d.querySelectorAll('button.summary-tile').length,6);
 assert.equal($('summary-classes').textContent,'5');assert.equal($('summary-students').textContent,'7');
 assert.equal($('summary-student-series'),null);
 assert.equal($('summary-student-caption').textContent,'Estudantes cadastrados');
 assert.equal($('summary-students').closest('button'),$('summary-class-open'));
 assert.equal($('summary-student-caption').closest('button'),$('summary-class-open'));
 assert.equal($('summary-student-open').title,'Estudantes por turma');
 assert.equal($('summary-student-open').classList.contains('summary-classes'),true);
 assert.equal($('summary-class-open').classList.contains('summary-students'),true);
 $('summary-student-open').querySelector('svg').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
 assert.equal($('summary-student-dialog').open,true);
 assert.match($('summary-student-dialog').textContent,/7 estudantes cadastrados/);
 assert.match($('summary-student-dialog').textContent,/1ª série · 5 estudantes/);
 assert.match($('summary-student-dialog').textContent,/2ª série · 1 estudantes/);
 assert.match($('summary-student-dialog').textContent,/3ª série · 1 estudantes/);
 $('summary-student-dialog').close();assert.equal($('summary-student-dialog'),null);
 assert.equal(d.activeElement,$('summary-student-open'));
 assert.equal($('summary-class-open').title,'Acompanhamento de médias');
 assert.equal($('summary-classes').closest('button'),$('summary-student-open'));
 assert.equal(d.querySelector('.summary-classes > span').textContent,'Turmas cadastradas');
 assert.equal(d.querySelector('.summary-classes > span').closest('button'),$('summary-student-open'));
 const wait=()=>new Promise(resolve=>w.setTimeout(resolve,0));
 $('summary-student-caption').click();await wait();assert.equal($('summary-class-dialog').open,true);assert.equal($('summary-grade-period').value,'1');assert.equal($('summary-grade-subject').value,'Sociologia');assert.match($('summary-grade-status').textContent,/Consultando/);assert.equal(uiMock.calls[0].ids.includes('f'),false);
 // Change filters before request completes: old results cannot overwrite new selection.
 $('summary-grade-period').value='2';$('summary-grade-period').dispatchEvent(new w.Event('change'));await wait();uiMock.pending[1]();await wait();assert.match($('summary-grade-results').textContent,/Bia/);assert.doesNotMatch($('summary-grade-results').textContent,/Ana|Fábio/);uiMock.pending[0]();await wait();assert.match($('summary-grade-results').textContent,/Bia/);assert.doesNotMatch($('summary-grade-results').textContent,/Ana/);
 $('summary-grade-period').value='1';$('summary-grade-period').dispatchEvent(new w.Event('change'));await wait();uiMock.pending[2]();await wait();assert.match($('summary-grade-results').textContent,/Ana/);assert.match($('summary-grade-results').textContent,/Davi/);assert.doesNotMatch($('summary-grade-results').textContent,/Caio|Eva|Fábio|outside/);assert.match($('summary-grade-results').textContent,/Sem médias calculadas/);assert.match($('summary-grade-results').textContent,/Sem estudantes/);assert.match($('summary-grade-status').textContent,/2 estudante\(s\) abaixo da média · 4 de 6/);
 $('summary-grade-subject').value='Geografia';$('summary-grade-subject').dispatchEvent(new w.Event('change'));await wait();assert.equal(uiMock.calls[3].filters.subject,'Geografia');assert.ok(uiMock.calls[3].ids.includes('f'));uiMock.pending[3]();await wait();assert.match($('summary-grade-results').textContent,/Fábio/);
 $('summary-grade-period').value='4';$('summary-grade-period').dispatchEvent(new w.Event('change'));await wait();$('summary-class-dialog').close();uiMock.pending[4]();await wait();assert.equal($('summary-class-dialog'),null);assert.equal(d.querySelectorAll('.summary-tile').length,6);assert.equal(JSON.stringify({students,grades}),original);
 dom.window.close();
 console.log('PASS: below-average rules, recoveries, zero vs missing, rounding, legacy, saved drafts only, owner/subject/year, batches, modal filters, stale response protection and unchanged six tiles.');
})().catch(e=>{console.error(e);process.exitCode=1});
