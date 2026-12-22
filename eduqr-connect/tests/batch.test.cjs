const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require(process.env.EDUQR_JSDOM||'jsdom');
const C=require('../core.js'),B=require('../batch.js');
const root='https://professor.see.pb.gov.br',base='/diario/minhas-turmas/listagem-turmas';
const scanner=fs.readFileSync(path.join(__dirname,'../scanner.js'),'utf8'),navjs=fs.readFileSync(path.join(__dirname,'../pagination.js'),'utf8');
const head='<a href="/auth/selecionar-ano-matricula"><h6>Ano Letivo: 2026 - TESTE</h6></a><nav><a>Diário</a><a>Sair</a></nav>';
const classTitle='<h4>Ensino Médio - 3ª Série A</h4><div><strong>Componente Curricular:</strong> Sociologia</div>';
const headersClass=['Escola','Etapa','Turma','Turno','Componente Curricular','Tipo ou Estrutura','É Semestral?','Semestre','Carga Horária','Ação'];
const headersLesson=['Data','Período','Modo de Aula','Tipo de Aula','Ações'];
const headersAttendance=['Data','Período','Tempo','Presença','Responsável','Ações'];
const table=(headers)=>'<table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody></tbody></table>';
function fixture(screen,total,start=1,flags={}){
 const route=screen==='classes'?base:base+'/turma/test-id/'+(screen==='lesson-list'?'registro-aula':'frequencia');
 const headers=screen==='classes'?headersClass:screen==='lesson-list'?headersLesson:headersAttendance;
 let dom=new JSDOM('<!doctype html><html><body>'+head+(screen==='classes'?'':classTitle)+'<input placeholder="dd/mm/aaaa" value="'+(flags.filtered?'17/12/2026':'')+'">'+table(headers)+'<div id="count"></div><ul class="ngx-pagination" role="navigation" aria-label="Pagination"></ul><form><button type="submit" id="save">Salvar</button></form></body></html>',{url:root+route,runScripts:'outside-only'});
 let w=dom.window,d=w.document,nav=d.querySelector('.ngx-pagination'),body=d.querySelector('tbody'),clicks=[],saved=0,submits=0;
 w.Element.prototype.getClientRects=function(){return [{width:10,height:10}]};
 d.getElementById('save').onclick=()=>saved++;d.querySelector('form').onsubmit=e=>{e.preventDefault();submits++};
 let page=start,lastTotal=total;
 const pageCount=Math.max(1,Math.ceil(total/10));
 function dataRows(p){
   return Array.from({length:Math.max(0,Math.min(10,lastTotal-(p-1)*10))},(_,i)=>{
     const n=(p-1)*10+i,dow=n%27+1,month=12-Math.floor(n/27),date=String(dow).padStart(2,'0')+'/'+String(month).padStart(2,'0')+'/2026';
     return screen==='classes'?['Escola Teste','Ensino Médio','Turma '+(n+1),'Integral','Sociologia','FGB','Não','—','2','<button>Visualizar</button>']:screen==='lesson-list'?[date,'4º Período','Aula','Avulso','<button>Visualizar</button>']:[date,'4º Período',((n%9)+1)+'º Tempo','100%','PROFESSOR FICTÍCIO','<button>Visualizar</button>'];
   });
 }
 function rows(p){body.innerHTML=dataRows(p).map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('');d.getElementById('count').textContent='Exibindo '+Math.min(p*10,lastTotal)+' de '+lastTotal+' registros'}
 function change(to){clicks.push(to);if(flags.noMove)return;
   page=to;renderNav();if(flags.changedTotal)lastTotal=total+1;
   w.setTimeout(()=>rows(to),4);
 }
 function item(cls,text,to){const li=d.createElement('li');li.className=cls;const a=d.createElement('a');a.innerHTML=text;a.onclick=()=>change(to);li.append(a);nav.append(li)}
 function renderNav(){
   nav.replaceChildren();
   if(page>1)item('pagination-previous','<span>page</span> «',page-1);
   // Show a bounded range of numeric buttons like SIAGE, exercising the directional fallback.
   for(let p=1;p<=pageCount;p++){
     if(p===page){const li=d.createElement('li');li.className='current';li.innerHTML='<span>You\'re on page</span><span>'+p+'</span>';nav.append(li)}
     else if(!flags.onlyArrows)item('','<span>page</span><span>'+p+'</span>',p);
   }
   if(page<pageCount)item('pagination-next','<span>page</span> »',page+1);
   if(flags.badLink){const a=nav.querySelector('.pagination-next a');if(a)a.setAttribute('href','/auth/logout')}
 }
 renderNav();rows(page);
 const read=async()=>JSON.parse(JSON.stringify(w.eval(scanner)));
 const navigate=async request=>{const fn=w.eval(navjs+'\n;paginateSiage');return JSON.parse(JSON.stringify(fn(request)))};
 return {read,navigate,clicks,get page(){return page},get saves(){return saved},get submits(){return submits},dom};
}
async function run(screen,total,start=1,flags={}){
 const f=fixture(screen,total,start,flags);let ws=null,cancel=false;
 try{
   const output=await B.collectAllPages({read:f.read,navigate:f.navigate,consume:async(s,o)=>{ws=C.merge(ws,s,Date.now(),{freshCoverage:o.first}).ws},progress:p=>{if(flags.cancelAfter&&p.pages>=flags.cancelAfter)cancel=true},isCancelled:()=>cancel,pollMs:3,pageWaitMs:150,timeoutMs:10000});
   assert.equal(f.saves,0);assert.equal(f.submits,0);
   return {output,ws,clicks:f.clicks.slice(),current:f.page};
 }finally{f.dom.window.close()}
}
(async()=>{
 let r=await run('classes',13);assert.equal(r.output.ok,true);assert.equal(r.output.pages,2);assert.equal(r.output.records,13);assert.equal(Object.keys(r.ws.classes).length,13);
 r=await run('lesson-list',38,1);assert.equal(r.output.ok,true);assert.equal(r.output.pages,4);assert.equal(C.ledgerInfo(r.ws.classes[r.ws.lastClassId].lessons).validCount,38);
 r=await run('attendance-list',81,5,{onlyArrows:true});assert.equal(r.output.ok,true);assert.equal(r.output.pages,9);assert.equal(r.output.records,81);assert.deepEqual(r.clicks.slice(0,4),[4,3,2,1]);assert.equal(r.current,9);assert.equal(C.ledgerInfo(r.ws.classes[r.ws.lastClassId].attendance).complete,true);
 r=await run('attendance-list',81,1,{filtered:true});assert.equal(r.output.ok,false);assert.equal(r.clicks.length,0);assert.equal(r.output.records,0);
 r=await run('attendance-list',81,1,{cancelAfter:2});assert.equal(r.output.ok,false);assert.equal(r.output.records,20);assert.equal(C.ledgerInfo(r.ws.classes[r.ws.lastClassId].attendance).complete,false);
 r=await run('attendance-list',81,1,{noMove:true,onlyArrows:true});assert.equal(r.output.ok,false);assert.equal(r.output.pages,1);
 r=await run('attendance-list',81,1,{badLink:true,onlyArrows:true});assert.equal(r.output.ok,false);assert.equal(r.clicks.length,0);
 r=await run('attendance-list',81,1,{changedTotal:true});assert.equal(r.output.ok,false);assert.equal(r.output.records,10);
 // Fresh auto coverage cannot inherit complete pages from an older scan.
 const old={year:2026,path:base+'/turma/test-id/frequencia',screen:'attendance-list',context:{id:'test-id',label:'3ª Série A',subject:'Sociologia'},attendanceList:{page:1,total:2,filtered:false,rows:[{date:'2026-12-01',time:'2'}]}};
 let w=C.merge(null,old).ws;w=C.merge(w,{...old,attendanceList:{...old.attendanceList,page:2,rows:[{date:'2026-12-02',time:'2'}]}}).ws;assert.equal(C.ledgerInfo(w.classes[w.lastClassId].attendance).complete,true);w=C.merge(w,old,Date.now(),{freshCoverage:true}).ws;assert.equal(C.ledgerInfo(w.classes[w.lastClassId].attendance).complete,false);
 console.log('PASS: lote automático de 13 turmas, 38 aulas, 81 frequências, retorno à página 1, controles de paginação, interrupção, filtros, salvamento bloqueado e cobertura nova.');
})().catch(e=>{console.error(e);process.exitCode=1});
