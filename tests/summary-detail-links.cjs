const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8'),S=require('../pedagogical-summary.js');
const A='1ª Série A',B='1ª Série B',C='2ª Série A',D='3ª Série A',classes=[A,B,C,D];
const state={students:[{id:'s1',turma:A},{id:'s2',turma:A},{id:'s2',turma:A},{id:'s3',turma:B}],activities:[{id:'a',turma:A},{id:'b',turma:A},{id:'c',turma:B},{id:'d',turma:C}],records:{'a|s1':{},'a|s2':{},'a|s3':{},'b|s2':{},'c|s3':null,'deleted|s1':{}},lessons:[{category:'Aula',classes:[A,B],checks:{[A]:'2027-02-01'}},{category:'Trabalho',classes:[A,B],checks:{[A]:'2027-02-01',[B]:'2027-02-01'}},{category:'Avaliação',classes:[A,C],checks:{[C]:'2027-02-02'}},{category:'Recuperação',classes:[D],checks:{}},{category:'Prova',classes:[A],checks:{[B]:'2027-02-01'}}]};
const initial=JSON.stringify(state),rows=S.classBreakdown(state,classes),totals=S.calculate(state,classes);
for(const key of ['activities','expected','done','lessonDone'])assert.equal([...rows.values()].reduce((n,r)=>n+r[key],0),totals[key]);
assert.equal(rows.get(A).expected,4);assert.equal(rows.get(A).done,3);assert.equal(rows.get(B).expected,1);assert.equal(rows.get(B).done,0);assert.equal(rows.get(C).expected,0);assert.equal(rows.get(D).lessonDone,0);assert.deepEqual([...rows.get(A).categories], [['Aula',1],['Trabalho',1]]);assert.deepEqual([...rows.get(C).categories],[['Avaliação',1]]);assert.equal(JSON.stringify(state),initial);
const exams=Array.from({length:104},(_,i)=>({id:String(i).padStart(3,'0'),config:i<100?{turma:A}:i<103?{turma:B}: {},notes_launched_at:'2027-02-01'}));const pending={id:'pending',config:{turma:C},notes_launched_at:null};
function mockClient({fail=false,changed=false,defer=false}={}){
 let auths=0;const calls=[],pendingCalls=[];
 const client={auth:{getUser:async()=>({data:{user:{id:changed&&++auths>1?'other':'teacher'}}})},from(table){assert.equal(table,'eduqr_exams');const filters={};return {select(fields){assert.equal(fields,'id,config');return this},eq(k,v){filters[k]=v;return this},not(k,op,v){filters.not=[k,op,v];return this},order(k){assert.equal(k,'id');return this},range(a,b){calls.push({filters,a,b});const response={data:[...exams,pending].filter(e=>e.notes_launched_at!==null).slice(a,b+1),error:fail?Error('Offline'):null};return defer?new Promise(resolve=>pendingCalls.push(()=>resolve(response))):Promise.resolve(response)}}}};return {client,calls,pendingCalls};
}
(async()=>{
 const mock=mockClient(),res=await S.correctedExamsByClass(mock.client,'teacher',classes);assert.equal(res.get(A),100);assert.equal(res.get(B),3);assert.equal(res.get(C),0);assert.equal(res.get('Sem turma identificada'),1);assert.deepEqual(mock.calls.map(c=>[c.a,c.b]),[[0,99],[100,199]]);assert.deepEqual(mock.calls[0].filters,{owner:'teacher',not:['notes_launched_at','is',null]});await assert.rejects(S.correctedExamsByClass(mockClient({fail:true}).client,'teacher',classes),/Offline/);await assert.rejects(S.correctedExamsByClass(mockClient({changed:true}).client,'teacher',classes),/Sessão alterada/);
 const dom=new JSDOM('<div id="view"></div>',{url:'https://eduqr-escolar.github.io/',runScripts:'outside-only'}),w=dom.window,d=w.document,$=id=>d.getElementById(id);
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
 w.user={id:'teacher'};w.db=state;w.$=$;w.eduqrMenuIcon=()=>'<svg></svg>';w.schoolRoster=()=>state.students;w.schoolActivities=()=>state.activities;w.EduQRClasses={list:()=>classes};w.client=mock.client;
 w.eval(read('pedagogical-summary.js'));$('view').innerHTML=w.summaryMarkup();w.refreshPedagogicalSummary();
 const cards=[...d.querySelectorAll('.summary-grid > button.summary-tile')];
 assert.equal(cards.length,6);assert.equal(d.querySelectorAll('.summary-tile > button,.summary-tile a').length,0);
 const expected=[['Turmas','Estudantes por turma'],['Estudantes','Acompanhamento de médias'],['Atividades','Atividades por turma'],['Conclusão','Entregas e pendências'],['Registros de aulas','Acompanhamento por turma'],['Avaliações corrigidas','Correções por turma']];
 for(const [i,card] of cards.entries()){
  assert.equal(card.type,'button');assert.equal(card.getAttribute('aria-haspopup'),'dialog');assert.equal(card.tabIndex,0);
  assert.deepEqual([...card.children].map(el=>el.localName),['svg','strong','span','small']);
  assert.equal(card.querySelector('span').textContent,expected[i][0]);assert.equal(card.querySelector('small').textContent.replace(/\u00ad/g,''),expected[i][1]);assert.equal($(card.getAttribute('aria-describedby')),card.querySelector('small'));
  for(const id of card.getAttribute('aria-labelledby').split(' '))assert.ok(card.contains($(id)));
  assert.ok(card.title);
 }
 assert.equal($('summary-percent').textContent,'60%');
 assert.equal($('summary-detail'),null);assert.equal($('summary-exam-status'),null);
 const countClient={auth:{getUser:async()=>({data:{user:{id:'teacher'}}})},from(table){assert.equal(table,'eduqr_exams');return {select(fields,opts){assert.equal(fields,'id');assert.equal(opts.count,'exact');return this},eq(k,v){assert.equal(v,'teacher');return this},not(){return Promise.resolve({count:104})}}}};
 w.client=countClient;await w.loadSummaryExams();assert.equal($('summary-exams').textContent,'104');assert.match($('summary-exams-open').title,/lançamento confirmado/);assert.equal($('summary-exams-open').hasAttribute('aria-busy'),false);
 w.client=null;await w.loadSummaryExams();assert.equal($('summary-exams').textContent,'—');assert.match($('summary-exams-open').title,/Consulta indisponível/);w.client=mock.client;
 const wait=()=>new Promise(resolve=>w.setTimeout(resolve,0));
 const detail=()=> $('summary-detail-dialog'),status=()=> $('summary-breakdown-status').textContent,contents=()=> $('summary-breakdown-results').textContent,open=kind=>$('summary-'+kind+'-open').querySelector('small').click(),close=()=>detail().close();
 open('activities');assert.match(status(),/4 atividades cadastradas/);assert.match(contents(),/1ª Série A2 atividades/);assert.match(contents(),/3ª Série A0 atividades/);close();
 open('percent');assert.match(status(),/60% · 3 de 5 entregas concluídas · 2 pendentes/);assert.match(contents(),/1ª Série A75%3 entregas concluídas · 1 pendente · 4 esperadas/);assert.match(contents(),/Sem entregas esperadas/);close();
 open('lessonDone');assert.match(status(),/4 registros realizados/);assert.match(contents(),/1ª Série A2 registrosAula: 1 · Trabalho: 1/);assert.match(contents(),/2ª Série A1 registroAvaliação: 1/);assert.match(contents(),/Nenhum registro realizado/);close();
 open('exams');await wait();assert.match(status(),/104 avaliações com lançamento confirmado/);assert.match(contents(),/1ª Série A100 avaliações/);assert.match(contents(),/1ª Série B3 avaliações/);assert.match(contents(),/Sem turma identificada1 avaliação/);assert.doesNotMatch(contents(),/pending/);close();
 w.client=mockClient({fail:true}).client;open('exams');await wait();assert.match(status(),/Consulta de avaliações indisponível/);assert.equal(contents(),'');close();
 const late=mockClient({defer:true});w.client=late.client;open('exams');await wait();assert.match(status(),/Consultando/);close();open('activities');assert.match(status(),/4 atividades cadastradas/);late.pendingCalls[0]();await wait();late.pendingCalls[1]();await wait();assert.match(status(),/4 atividades cadastradas/);close();
 assert.equal(JSON.stringify(state),initial);assert.equal(d.querySelectorAll('.summary-tile').length,6);dom.window.close();
 console.log('PASS: six fully clickable cards with explanatory subtitles and no separate links, exact totals, eligible delivery pairs, checked lesson categories, confirmed exam pagination/ownership, error and stale completion handling, and read-only data.');
})().catch(e=>{console.error(e);process.exitCode=1});
