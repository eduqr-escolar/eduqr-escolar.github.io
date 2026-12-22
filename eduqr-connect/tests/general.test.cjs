const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const C=require('../core.js'),B=require('../batch.js'),G=require('../general.js');
const base='/diario/minhas-turmas/listagem-turmas',origin='https://professor.see.pb.gov.br';
const src=n=>fs.readFileSync(path.join(__dirname,'..',n+'.js'),'utf8');
const scanner=src('scanner'),navJS=src('navigation'),pageJS=src('pagination');
const listHeaders=['Escola','Etapa','Turma','Turno','Componente Curricular','Tipo ou Estrutura','É Semestral?','Semestre','Carga Horária','Ação'];
const lessonHeaders=['Data','Período','Modo de Aula','Tipo de Aula','Ações'];
const attHeaders=['Data','Período','Tempo','Presença','Responsável','Ações'];
const table=(headers,rows)=>'<table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const months=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const cal=table(['Mês/Dias',...Array.from({length:31},(_,i)=>String(i+1).padStart(2,'0')),'Total de dias registrados'],months.map(m=>[m,...Array.from({length:31},()=>'<span class="presenca" style="background-color:white"></span>'),'0']))+table(['Período','Início do Período','Fim do Período','Dias Letivos'],[['1º Período','10/02/2026','23/04/2026','50'],['2º Período','24/04/2026','23/07/2026','50'],['3º Período','24/07/2026','05/10/2026','51'],['4º Período','06/10/2026','18/12/2026','49']]);
function fixture({size=13,missingControl=false,wrongClass=false,invalidAt=-1,combinedAt=-1}={}){
 const dom=new JSDOM('<html><body></body></html>',{url:origin+base,runScripts:'outside-only'});
 const w=dom.window,d=w.document;w.Element.prototype.getClientRects=()=>[{width:10,height:10}];
 let page=2,screen='classes',klass=0,calendar=false,saves=0,clicks=[];
 const head='<a href="/auth/selecionar-ano-matricula"><h6>Ano Letivo: 2026 - TESTE</h6></a><nav><a>Diário</a><a>Sair</a></nav>';
 const totals=()=>screen==='classes'?size:screen==='lesson-list'?(klass===0?38:11):klass===0?81:12;
 const date=n=>String(n%26+1).padStart(2,'0')+'/'+String(12-Math.floor(n/26)).padStart(2,'0')+'/2026';
 const detail=()=>base+'/turma/id-'+klass;
 function render(){
   const route=screen==='classes'?base:detail()+(screen==='lesson-list'?'/registro-aula':screen==='attendance-list'?'/frequencia':'');
   dom.reconfigure({url:origin+route});
   let html=head;
   if(screen!=='classes')html+='<a href="'+base+'" id="directory">Listagem de Turmas</a><h4>Ensino Médio - Turma '+(klass+1)+'</h4><div><strong>Componente Curricular:</strong> Sociologia</div><button type="button" role="tab" id="registro-aula-2025">Registro de Aula</button><button type="button" role="tab" id="frequencia">Frequência</button>';
   if(screen!=='class-detail'){
     const total=totals(),rows=Array.from({length:Math.max(0,Math.min(10,total-(page-1)*10))},(_,i)=>{
       const n=(page-1)*10+i;
       if(screen==='classes')return ['Escola Teste','Ensino Médio','Turma '+(n+1),'Integral','Sociologia','FGB','Não','—','2','<button type="button" id="btn-visualizar" data-index="'+n+'" title="'+(missingControl&&n===0?'Editar':'Visualizar')+'">Visualizar</button>'];
       if(screen==='lesson-list')return [date(n),'4º Período','Aula','Avulso','<button>Visualizar</button>'];
       return [date(n),'4º Período',klass===invalidAt&&n===10?'FORMATO FICTÍCIO NÃO IDENTIFICADO':klass===combinedAt&&n===10?'1º Tempo, 2º Tempo':((n%9)+1)+'º Tempo','100%','PROFESSOR FICTÍCIO','<button>Visualizar</button>'];
     });
     html+=table(screen==='classes'?listHeaders:screen==='lesson-list'?lessonHeaders:attHeaders,rows);
     html+='<div>Exibindo '+Math.min(page*10,total)+' de '+total+' registros</div><ul class="ngx-pagination" role="navigation" aria-label="Pagination">';
     if(page>1)html+='<li class="pagination-previous"><a data-page="'+(page-1)+'">«</a></li>';
     for(let n=1;n<=Math.max(1,Math.ceil(total/10));n++)html+=n===page?'<li class="current"><span>You\'re on page</span><span>'+n+'</span></li>':'<li><a data-page="'+n+'"><span>page</span><span>'+n+'</span></a></li>';
     if(page<Math.ceil(total/10))html+='<li class="pagination-next"><a data-page="'+(page+1)+'">»</a></li>';
     html+='</ul>';
   }
   if(screen==='lesson-list')html+='<button type="button" id="calendar">Calendário Escolar Anual</button>';
   if(calendar)html+='<div role="dialog"><h3>Calendário Anual</h3>'+cal+'<button type="button" id="close">Voltar</button></div>';
   html+='<form><button type="submit" id="save">Salvar</button></form>';d.body.innerHTML=html;
   d.querySelector('form').onsubmit=e=>{e.preventDefault();saves++};d.getElementById('save').onclick=()=>saves++;
   const on=(id,fn)=>{const e=d.getElementById(id);if(e)e.onclick=ev=>{ev.preventDefault();fn();render();}};
   on('directory',()=>{clicks.push('directory');page=1;screen='classes';calendar=false;});
   on('registro-aula-2025',()=>{clicks.push('lessons');screen='lesson-list';page=1;});
   on('frequencia',()=>{clicks.push('attendance');screen='attendance-list';page=1;});
   on('calendar',()=>{clicks.push('calendar');calendar=true;});
   on('close',()=>{clicks.push('close');calendar=false;});
   d.querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>{klass=Number(b.dataset.index)+(wrongClass?1:0);clicks.push('open:'+klass);screen='class-detail';render()});
   d.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page=Number(b.dataset.page);clicks.push('page:'+page);render()});
 }
 render();
 const read=async()=>JSON.parse(JSON.stringify(w.eval(scanner)));
 const hop=async r=>w.eval(navJS+'\n;navigateSiage')(r);
 const turnPage=async r=>w.eval(pageJS+'\n;paginateSiage')(r);
 return {read,hop,turnPage,dom,clicks,get saves(){return saves}};
}
async function run(opts={}){
 const f=fixture(opts);let ws=null,cancel=false,history=[];
 try{
   const state=await G.run({lessonsOnly:opts.lessonsOnly===true,read:f.read,hop:f.hop,turnPage:f.turnPage,collect:o=>B.collectAllPages({...o,wait:async()=>{},pollMs:1,pageWaitMs:4000}),consume:async(s,o)=>{ws=C.merge(ws,s,Date.now(),o).ws;},
     bind:async(c,ctx)=>{const k=C.classKey(ws.year,c);ws.classes[k].routeId=ctx.id;ws.contexts[ctx.id]=k;return k;},
     clearCoverage:async()=>{},verify:(id,k)=>C.ledgerInfo(ws.classes[id]?.[k]),
     report:async s=>{history.push(s);if(opts.cancelAfter&&s.completed===opts.cancelAfter)cancel=true;},isCancelled:()=>cancel,wait:async()=>{},pollMs:1,transitionMs:400,timeoutMs:120000});
   assert.equal(f.saves,0);
   return {state,ws,clicks:f.clicks,history};
 }finally{f.dom.window.close()}
}
(async()=>{
 const only=await run({lessonsOnly:true});assert.equal(only.state.status,'complete',only.state.message);assert.equal(only.state.completed,13);assert.ok(!only.clicks.includes('attendance'));assert.ok(only.state.rows.every(r=>r.attendance===null));
 const r=await run();assert.equal(r.state.status,'complete',r.state.message);assert.equal(r.state.classTotal,13);assert.equal(r.state.completed,13);assert.equal(r.state.rows[0].lessons.records,38);assert.equal(r.state.rows[0].attendance.records,81);
 assert.equal(r.state.rows.reduce((n,x)=>n+x.lessons.records,0),170);assert.equal(r.state.rows.reduce((n,x)=>n+x.attendance.records,0),225);assert.equal(r.state.rows.every(x=>x.calendar.complete&&x.calendar.dates===365),true);assert.equal(Object.keys(r.ws.classes).length,13);assert.equal(r.clicks.filter(x=>x.startsWith('open:')).length,13);
 assert.ok(r.history.some(h=>h.phase==='calendar'&&h.currentLabel==='Turma 13'));
 const partial=await run({invalidAt:9,combinedAt:10});
 assert.equal(partial.state.status,'review',partial.state.message);assert.equal(partial.state.visited,13);assert.equal(partial.state.completed,12);assert.equal(partial.state.review,1);
 const flagged=partial.state.rows[9];assert.equal(flagged.status,'review');assert.equal(flagged.attendance.read,12);assert.equal(flagged.attendance.records,11);assert.equal(flagged.attendance.invalidTimes,1);assert.equal(flagged.attendance.invalidDates,0);
 assert.equal(flagged.attendance.issues[0].page,2);assert.equal(flagged.attendance.issues[0].line,1);assert.equal(flagged.attendance.issues[0].time,null);
 assert.equal(partial.state.rows[10].attendance.complete,true);assert.equal(partial.state.rows[12].status,'complete');
 assert.ok(!JSON.stringify(partial.state).includes('FORMATO FICTÍCIO'));
 const flaggedClass=partial.ws.classes[flagged.classId],info=C.ledgerInfo(flaggedClass.attendance);
 assert.equal(info.complete,false);
 const missingTime=[{year:2026,scope:partial.ws.scope,classId:flagged.classId,weekday:C.weekday('2026-12-11'),time:'9'}];
 assert.equal(C.evaluate(partial.ws,missingTime,'2026-12-11','2026-12-11',Date.now(),'2026-12-21')[0].attendance,'unknown');
 const combinedClass=partial.ws.classes[partial.state.rows[10].classId];
 const multi=C.ledgerInfo(combinedClass.attendance).rows.find(r=>r.times?.length===2);assert.deepEqual(multi.times,['1','2']);
 const schedule=['1','2'].map(time=>({year:2026,scope:partial.ws.scope,classId:partial.state.rows[10].classId,weekday:C.weekday(multi.date),time}));
 assert.deepEqual(C.evaluate(partial.ws,schedule,multi.date,multi.date,Date.now(),'2026-12-21').map(r=>r.attendance),['registered','registered']);
 const bad=await run({missingControl:true});assert.equal(bad.state.status,'incomplete');assert.equal(bad.state.completed,0);assert.ok(!bad.clicks.some(x=>x.startsWith('open:')));
 const wrong=await run({wrongClass:true});assert.equal(wrong.state.status,'incomplete');assert.equal(wrong.state.completed,0);
 const stopped=await run({cancelAfter:1});assert.equal(stopped.state.status,'cancelled');assert.equal(stopped.state.completed,1);assert.equal(stopped.state.rows[1].status,'waiting');
 console.log('PASS: 13 turmas em 2 páginas, 170 aulas, 225 frequências, 13 calendários completos; exceção na 10ª turma sem interromper as restantes, múltiplos tempos, controles ausentes, turma incorreta e interrupção; zero cliques em Salvar.');
})().catch(e=>{console.error(e);process.exitCode=1});
