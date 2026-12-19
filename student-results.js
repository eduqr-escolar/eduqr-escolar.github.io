/* Student portal: display published grades using the shared calculation rules. */
const StudentResults=(()=>{
 const R=GradeRules;
 function describe(d,year){
  const o=R.outcome(d,year);
  if(o.m===null)return {...o,state:'incomplete',label:'Notas incompletas',message:'Aguarde a publicação das notas dos bimestres restantes.'};
  if(o.m>=6)return {...o,state:'approved',label:'Aprovado',message:'Você atingiu a média anual necessária e não precisa realizar a prova final.'};
  if(o.final===null)return {...o,state:'pending',label:'Prova final pendente',message:o.need>10?'A nota necessária ultrapassa 10,0. Consulte seu professor.':'Você precisa realizar a prova final ou aguardar a publicação da nota.'};
  if(o.final>=5)return {...o,state:'approved',label:'Aprovado após a final',message:'Você atingiu a média necessária após a prova final.'};
  return {...o,state:'failed',label:'Reprovado após a final',message:'Você não atingiu a média necessária após a prova final.'};
 }
 function render(parent,rows){
  const add=(p,tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;p.append(e);return e};
  parent.replaceChildren();
  for(const g of rows.slice().sort((a,b)=>Number(b.year)-Number(a.year)||String(a.subject).localeCompare(String(b.subject),'pt-BR'))){
   const d=g.notes||{},o=describe(d,g.year),box=add(parent,'article',undefined,'school-result');
   box.dataset.state=o.state;
   add(box,'h3',g.subject+' · '+g.year);
   if(g.professor)add(box,'p',g.professor);
   const bims=add(box,'div',undefined,'result-bims');
   for(const k of ['1','2','3','4']){const tile=add(bims,'div');add(tile,'small',k+'º BIM');add(tile,'strong',R.fmt(R.bim(d[k],g.year)))}
   const metrics=add(box,'div',undefined,'result-metrics');
   const metric=(label,value)=>{const cell=add(metrics,'div');add(cell,'small',label);add(cell,'strong',value)};
   metric('Média anual',R.fmt(o.m));
   if(o.m!==null&&o.m<6){metric('Nota necessária na final',o.need>10?'Acima de 10':R.fmt(o.need));metric('Nota obtida na final',R.fmtRaw(R.valid(d.final)?d.final:null));metric('Média ponderada após a final',R.fmt(o.final))}
   add(box,'p',o.label,'result-status');add(box,'p',o.message);
   const detail=add(box,'details');add(detail,'summary','Ver notas das avaliações');
   for(const k of ['1','2','3','4']){const b=d[k];add(detail,'h4',k+'º bimestre · Média: '+R.fmt(R.bim(b,g.year)));if(Array.isArray(b?.ex))for(const [i,e] of b.ex.entries())add(detail,'p','Avaliação '+(i+1)+': '+R.fmtRaw(e?.n)+(R.valid(e?.r)?' · Recuperação: '+R.fmtRaw(e.r):'')+' · Considerada: '+R.fmtRaw(R.effective(e)));else add(detail,'p','Não lançado.')}
  }
 }
 return {describe,render};
})();
