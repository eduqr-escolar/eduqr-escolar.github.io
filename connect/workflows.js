/* EduQR Connect — fluxos locais de homologação. Nenhum acesso remoto. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectWorkflows=api})(globalThis,function(){
 'use strict';
 const safe=(v,max)=>typeof v==='string'&&v===v.trim()&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
 const norm=v=>v.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
 const dateOK=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 function parseRoster(text){
  if(typeof text!=='string'||text.length>300000)throw Error('Lista de estudantes muito extensa.');
  const lines=text.split(/\r\n|\n|\r/).map(x=>x.trim()).filter(Boolean);
  if(!lines.length||lines.length>1000)throw Error('Cole entre 1 e 1000 estudantes.');
  const rows=[],errors=[],ids=new Set();
  lines.forEach((line,i)=>{
   const parts=line.split(/\t|;/).map(v=>v.trim()),[name,registration]=parts;
   if(i===0&&parts.length===2&&['nome','estudante','aluno'].includes(norm(name))&&['matrícula','matricula','siage'].includes(norm(registration)))return;
   if(parts.length!==2||!safe(name,250)||!safe(registration,100)||/[;,\t]/.test(registration)||/^[=+\-@]/.test(registration)){errors.push('Linha '+(i+1)+': use nome e matrícula válida.');return;}
   if(ids.has(registration)){errors.push('Linha '+(i+1)+': matrícula duplicada.');return;}
   ids.add(registration);rows.push({name,registration});
  });
  if(errors.length)throw Error(errors.slice(0,5).join(' ') + (errors.length>5?' Mais '+(errors.length-5)+' erro(s).':''));
  if(!rows.length)throw Error('Nenhum estudante válido.');
  return rows;
 }
 function rosterText(rows){return rows.map(r=>r.name+'\t'+r.registration).join('\n')}
 function matchGrades(p,rosterTextValue){
  const roster=parseRoster(rosterTextValue),byId=new Map(roster.map(r=>[r.registration,r])),rows=p.rows.map(r=>{
   const target=byId.get(r.registration);
   const status=!r.registration?'Sem matrícula':!target?'Não encontrada':norm(target.name)!==norm(r.name)?'Nome divergente':'Correspondência';
   return {...r,targetName:target?.name||'',status};
  });
  return {rows,matched:rows.filter(r=>r.status==='Correspondência').length,blocked:rows.filter(r=>r.status!=='Correspondência').length,notInPackage:roster.filter(r=>!p.rows.some(v=>v.registration===r.registration)).length};
 }
 const pedagogyFields={planReference:['Referência do plano de ensino',250],thematicUnit:['Unidade temática',250],knowledgeObjects:['Objetos de conhecimento',1000],competencies:['Competências / campo de experiências',1000],skills:['Habilidades',1000],methodology:['Metodologia',1000],observations:['Observações',1000]};
 const modeLabels={aula:'Aula',avaliacao:'Avaliação'},typeLabels={plano:'Plano de Ensino',avulso:'Avulso'};
 function validatePedagogy(p){
  if(!p||typeof p!=='object'||Array.isArray(p)||p.version!==1||p.confirmed!==true||!Object.hasOwn(modeLabels,p.mode)||!Object.hasOwn(typeLabels,p.type))throw Error('Confirme o modo e o tipo de aula do SIAGE.');
  const out={version:1,mode:p.mode,type:p.type,confirmed:true};
  for(const [key,[label,max]] of Object.entries(pedagogyFields)){
   const v=p[key]===undefined?'':p[key];
   // Textarea admite linhas reais; controles de texto invisíveis e CR isolado não são admitidos.
   if(typeof v!=='string'||v.length>max||v.trim()!==v||/[\u0000-\u0009\u000b-\u001f\u007f]/.test(v))throw Error(label+': revise o texto (máximo '+max+' caracteres).');
   out[key]=v;
  }
  if(out.type==='plano'&&!out.planReference)throw Error('Informe a referência do plano de ensino para conferência manual.');
  if(out.type==='avulso'&&out.planReference)throw Error('Uma aula avulsa não pode conter referência a plano de ensino.');
  if(out.type==='avulso'&&!out.knowledgeObjects)throw Error('Informe os objetos de conhecimento da aula avulsa.');
  return out;
 }
 function pedagogySummary(p){
  return {total:p.rows.length,detailed:p.rows.filter(r=>r.pedagogy).length,basic:p.rows.filter(r=>!r.pedagogy).length};
 }
 function pedagogyText(p){const v=validatePedagogy(p);return [['Modo de aula',modeLabels[v.mode]],['Tipo de aula',typeLabels[v.type]],...Object.entries(pedagogyFields).filter(([k])=>v[k]).map(([k,[l]])=>[l,v[k]])]}
 function validateLessons(p){
  const s=p?.scope;
  if(p?.format!=='eduqr-connect'||p.version!==1||p.kind!=='lessons'||!s||!safe(s.className,100)||!safe(s.subject,100)||!Number.isInteger(s.year)||s.year<2000||s.year>2100||!['1','2','3','4'].includes(s.period)||!Array.isArray(p.rows)||!p.rows.length||p.rows.length>500)throw Error('Pacote de aulas inválido.');
  if(p.source!==undefined&&!['confirmed-timetable','checklist'].includes(p.source))throw Error('Origem do registro inválida.');
  const ids=new Set(),slots=new Set();
  for(const r of p.rows){
   if(!r||!safe(r.lessonId,100)||!safe(r.title,500)||!safe(r.category,100)||!dateOK(r.date)||Number(r.date.slice(0,4))!==s.year||!Number.isInteger(r.slot)||r.slot<1||r.slot>20)throw Error('Revise data, horário e conteúdo.');
   if(ids.has(r.lessonId))throw Error('Registro duplicado.');ids.add(r.lessonId);
   const key=r.date+'|'+r.slot;if(slots.has(key))throw Error('Duas aulas no mesmo dia e horário.');slots.add(key);
  }
  const out={format:p.format,version:1,kind:'lessons',source:p.source||'checklist',scope:{className:s.className,subject:s.subject,year:s.year,period:s.period},rows:p.rows.map(r=>({lessonId:r.lessonId,title:r.title,category:r.category,date:r.date,slot:r.slot,...(Object.hasOwn(r,'pedagogy')?{pedagogy:validatePedagogy(r.pedagogy)}:{})}))};
  if(new TextEncoder().encode(JSON.stringify(out,null,2)).length>1048576)throw Error('Arquivo acima de 1 MB. Divida o lote de aulas.');return out;
 }
 function prepareLessons(scope,source,entries,calendar){
  if(!Array.isArray(entries)||!entries.length||!Array.isArray(source))throw Error('Selecione aulas realizadas.');
  const rows=entries.map(e=>{
   const r=source.find(r=>r.id===e.lessonId&&r.subject===scope.subject&&r.year===scope.year&&r.period===scope.period&&r.classes.includes(scope.className)&&Object.hasOwn(r.checks,scope.className));
   if(!r)throw Error('Aula não marcada como realizada nesta turma.');
   if(!dateOK(e.date)||calendar.period(e.date,scope.year)!==scope.period)throw Error('Informe uma data real dentro do bimestre.');
   if(e.date>calendar.date())throw Error('Não registre aula futura.');
   const day=calendar.classify?.(e.date);
   if(day&&!day.instructional)throw Error(day.label+': data fora dos dias letivos previstos.');
   if(day?.special&&!e.specialConfirmed)throw Error('Confirme a realização da aula em '+day.label+'.');
   return {lessonId:r.id,title:r.title,category:r.category,date:e.date,slot:e.slot,...(Object.hasOwn(e,'pedagogy')?{pedagogy:e.pedagogy}:{})};
  });
  return validateLessons({format:'eduqr-connect',version:1,kind:'lessons',scope,rows});
 }
 return {parseRoster,rosterText,matchGrades,validateLessons,prepareLessons,validatePedagogy,pedagogySummary,pedagogyText,pedagogyFields,modeLabels,typeLabels};
});
