/* Diário SIAGE 2027: planejamento separado de registros locais confirmados. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectDiary=api})(globalThis,function(){
 'use strict';
 const fields=['year','period','date','slot','className','subject'];
 const same=(a,b)=>!!a&&!!b&&fields.every(k=>a[k]===b[k]);
 const id=s=>JSON.stringify(fields.map(k=>s[k]));
 const text=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())throw Error('Preencha os campos obrigatórios e respeite os limites.');return v.trim()};
 function scope(r,C){return {year:2027,period:C.period(r.date,2027),date:r.date,slot:r.slot,className:r.className,subject:r.subject}}
 function valid(s){return s?.year===2027&&['1','2','3','4'].includes(s.period)&&/^2027-\d{2}-\d{2}$/.test(s.date)&&Number.isInteger(s.slot)&&s.slot>=1&&s.slot<=20&&typeof s.className==='string'&&s.className.length>0&&s.className.length<=100&&typeof s.subject==='string'&&s.subject.length>0&&s.subject.length<=100}
 function content(r){return {title:text(r.title,1000,true),methodology:text(r.methodology,300,true),mode:['Aula','Avaliação'].includes(r.mode)?r.mode:(()=>{throw Error('Modo inválido.')})(),type:'Avulso',observations:text(r.observations,1000)}}
 const defaults=()=>({title:'',methodology:'Aula dialogada',mode:'Aula',type:'Avulso',observations:''});
 const empty=()=>({version:1,revision:0,plans:[],lessons:[]});
 function validate(h){
  if(!h||h.version!==1||!Number.isSafeInteger(h.revision)||h.revision<0)throw Error('Diário local inválido; dados preservados.');
  const list=(rows)=>{if(!Array.isArray(rows)||rows.length>5000)throw Error('Limite ou dados do diário inválidos.');const seen=new Set();return rows.map(r=>{if(!valid(r.scope)||seen.has(id(r.scope)))throw Error('Aula duplicada ou inválida.');seen.add(id(r.scope));return {scope:Object.fromEntries(fields.map(k=>[k,r.scope[k]])),...content(r)}})};
  return {version:1,revision:h.revision,plans:list(h.plans),lessons:list(h.lessons)};
 }
 const find=(rows,s)=>rows.find(r=>same(r.scope,s));
 function forecast(T,C,data,classes){return ['1','2','3','4'].flatMap(p=>T.suggest(data,p,C,classes)).map(r=>({...r,scope:scope(r,C)})).sort((a,b)=>a.date.localeCompare(b.date)||a.slot-b.slot)}
 function assertForecast(s,forecast){if(!valid(s)||!forecast.some(r=>same(r.scope,s)))throw Error('A aula não está prevista no horário atual.');}
 function plan(h,rows,forecast,expected){
  if(h.revision!==expected)throw Error('O diário mudou em outra tela. Reabra o planejamento.');
  const next=new Map(h.plans.map(r=>[id(r.scope),r]));
  for(const r of rows){assertForecast(r.scope,forecast);if(find(h.lessons,r.scope))throw Error('Aula já confirmada; planejamento preservado.');if(!r.title.trim())next.delete(id(r.scope));else next.set(id(r.scope),{scope:r.scope,...content(r)})}
  return validate({...h,revision:h.revision+1,plans:[...next.values()]});
 }
 function confirmLesson(h,r,forecast,C,expected,confirmed,special){
  if(h.revision!==expected)throw Error('O diário mudou em outra tela. Reabra a aula.');
  assertForecast(r.scope,forecast);const day=C.classify(r.scope.date);
  if(r.scope.date>C.date()||!day?.instructional||confirmed!==true||day.special&&special!==true)throw Error('Confirme a realização da aula em data letiva já alcançada.');
  if(h.lessons.some(x=>x.scope.date===r.scope.date&&x.scope.slot===r.scope.slot&&!same(x.scope,r.scope)))throw Error('Já há aula confirmada neste horário para outra turma.');
  return validate({...h,revision:h.revision+1,lessons:[...h.lessons.filter(x=>!same(x.scope,r.scope)),{scope:r.scope,...content(r)}]});
 }
 // O lote só usa linhas vazias da turma/disciplina selecionada e nunca
 // substitui registros confirmados ou planejamento já preenchido.
 function previewFill(rows,raw){
  if(typeof raw!=='string'||raw.length>500000)throw Error('Lista de conteúdos muito extensa.');
  const lines=raw.split(/\r\n|\n|\r/).map(x=>x.trim()).filter(Boolean);
  if(!lines.length)throw Error('Cole um conteúdo por linha.');
  if(lines.length>5000||lines.some(x=>x.length>1000||/[\u0000-\u001f\u007f]/.test(x)))throw Error('Revise os conteúdos: máximo de 1000 caracteres por linha.');
  if(!Array.isArray(rows)||!rows.length)throw Error('Selecione a turma e a disciplina.');
  const ordered=rows.filter(r=>!r.confirmed&&!r.title.trim()).sort((a,b)=>a.scope.date.localeCompare(b.scope.date)||a.scope.slot-b.scope.slot);
  if(lines.length>ordered.length)throw Error('Há '+lines.length+' conteúdos, mas apenas '+ordered.length+' aulas vazias disponíveis. Divida a lista ou altere o filtro.');
  return lines.map((title,i)=>({scope:ordered[i].scope,title}));
 }
 function prepareLessons(h,scopes,forecast,C,W){
  if(!Array.isArray(scopes)||!scopes.length||scopes.length>500)throw Error('Selecione até 500 aulas confirmadas.');
  const first=scopes[0],scope={year:first.year,period:first.period,className:first.className,subject:first.subject};
  const rows=scopes.map(s=>{
   assertForecast(s,forecast);
   if(s.year!==scope.year||s.period!==scope.period||s.className!==scope.className||s.subject!==scope.subject)throw Error('Agrupe aulas da mesma turma, disciplina e bimestre.');
   if(s.date>C.date()||!C.classify(s.date)?.instructional)throw Error('Data não disponível para preparação.');
   const r=find(h.lessons,s);if(!r)throw Error('Confirme a aula realizada antes de preparar o arquivo.');
   const title=r.title.replace(/\s+/g,' ').slice(0,500).trim();
   return {lessonId:'diary-'+s.date+'-A'+s.slot,title,category:r.mode,date:s.date,slot:s.slot,pedagogy:{version:1,mode:r.mode==='Avaliação'?'avaliacao':'aula',type:'avulso',confirmed:true,knowledgeObjects:r.title,methodology:r.methodology,observations:r.observations}};
  }).sort((a,b)=>a.date.localeCompare(b.date)||a.slot-b.slot);
  return W.validateLessons({format:'eduqr-connect',version:1,kind:'lessons',source:'confirmed-timetable',scope,rows});
 }
 function attendanceDraft(sheet){return sheet.rows.map(x=>({...x,status:sheet.revision?x.status:'present'}))}
 function status(h,attendance,s){const a=attendance.records.find(r=>same(r.scope,s));return {planned:!!find(h.plans,s),lesson:!!find(h.lessons,s),attendance:!!a&&a.rows.length>0&&a.rows.every(x=>x.status!=='pending')}}
 function pending(rows,h,a,today){return rows.filter(r=>r.date<today).filter(r=>{const v=status(h,a,r.scope);return !v.lesson||!v.attendance})}
 function key(owner){return 'eduqr-connect-diary:2027:'+text(owner,150,true)}
 function load(storage,owner){const raw=storage.getItem(key(owner));return raw===null?empty():validate(JSON.parse(raw))}
 function save(storage,owner,h){const v=validate(h);storage.setItem(key(owner),JSON.stringify(v));return v}
 return {same,id,scope,defaults,empty,validate,find,forecast,plan,confirmLesson,previewFill,prepareLessons,attendanceDraft,status,pending,key,load,save};
});
