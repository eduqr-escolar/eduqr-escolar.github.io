/* Frequência local de homologação. Nunca infere presença a partir de QR ou calendário. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectAttendance=api})(globalThis,function(){
 'use strict';
 const clean=(s,max)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
 const dateOK=v=>typeof v==='string'&&/^2027-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 const validScope=s=>s&&s.year===2027&&['1','2','3','4'].includes(s.period)&&clean(s.className,100)&&clean(s.subject,100)&&dateOK(s.date)&&Number.isInteger(s.slot)&&s.slot>=1&&s.slot<=20;
 const scopeCopy=s=>({year:s.year,period:s.period,className:s.className,subject:s.subject,date:s.date,slot:s.slot});
 const identity=s=>s.date+'|'+s.slot;
 const sameScope=(a,b)=>validScope(a)&&validScope(b)&&Object.keys(scopeCopy(a)).every(k=>a[k]===b[k]);
 const empty=()=>({version:1,records:[]});
 const validStatus=v=>['present','absent','pending'].includes(v);
 const label={present:'Presente',absent:'Falta',pending:'Não lançada'};
 const maxRecords=3000,maxEntries=30000;
 function validateState(h){
  if(!h||h.version!==1||!Array.isArray(h.records)||h.records.length>maxRecords)throw Error('Arquivo de frequência local inválido.');
  const ids=new Set();let total=0;
  const records=h.records.map(r=>{
   if(!r||!validScope(r.scope)||ids.has(identity(r.scope))||!Number.isInteger(r.revision)||r.revision<1||!Array.isArray(r.rows)||!r.rows.length||r.rows.length>1000)throw Error('Registro de frequência inválido.');
   ids.add(identity(r.scope));const students=new Set();
   const rows=r.rows.map(x=>{if(!x||!clean(x.studentId,100)||students.has(x.studentId)||!validStatus(x.status))throw Error('Estudante ou frequência inválida.');students.add(x.studentId);return {studentId:x.studentId,status:x.status}});
   total+=rows.length;return {scope:scopeCopy(r.scope),revision:r.revision,rows};
  });if(total>maxEntries)throw Error('Limite do armazenamento local atingido.');
  return {version:1,records};
 }
 function roster(students,className){
  if(!Array.isArray(students))throw Error('Lista de estudantes indisponível.');
  const list=students.filter(s=>s?.turma===className),ids=new Set(),registrations=new Set();
  if(!list.length||list.length>1000)throw Error('Nenhum estudante disponível ou turma acima do limite.');
  return list.map(s=>{
   const name=typeof s.nome==='string'?s.nome.trim():'',id=s.id,registration=typeof s.matricula==='string'?s.matricula.trim():'';
   if(!clean(id,100)||ids.has(id)||!clean(name,250)||registration&&!clean(registration,100)||registration&&registrations.has(registration))throw Error('Cadastro de estudantes inconsistente; confira identificadores e matrículas.');
   ids.add(id);if(registration)registrations.add(registration);return {studentId:id,name,registration};
  }).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 }
 function checkScope(scope,calendar,forecast){
  if(!validScope(scope)||calendar.period(scope.date,scope.year)!==scope.period||scope.date>calendar.date())throw Error('Data da aula inválida ou futura.');
  const d=calendar.classify(scope.date);
  if(!d?.instructional||!Array.isArray(forecast)||!forecast.some(r=>r.date===scope.date&&r.slot===scope.slot&&r.className===scope.className&&r.subject===scope.subject))throw Error('Aula não prevista para esta turma/horário no calendário.');
  return d;
 }
 function sameRoster(rows,students){return rows.length===students.length&&students.every(s=>rows.some(r=>r.studentId===s.studentId))}
 function loadSheet(h,scope,students){
  const old=h.records.find(r=>identity(r.scope)===identity(scope));
  if(old&&!sameScope(old.scope,scope))throw Error('Já existe frequência de outra turma/disciplina neste dia e horário. Registro preservado.');
  if(old&&!sameRoster(old.rows,students))throw Error('A lista da turma mudou desde o registro. Frequência anterior preservada; confira a composição histórica antes de exportar.');
  return {revision:old?.revision||0,rows:students.map(s=>({...s,status:old?.rows.find(r=>r.studentId===s.studentId)?.status||'pending'}))};
 }
 function saveSheet(h,scope,students,rows,expected,calendar,forecast,confirmed,specialConfirmed){
  const day=checkScope(scope,calendar,forecast);
  if(confirmed!==true||day.special&&specialConfirmed!==true)throw Error('Confirme que a aula ocorreu, inclusive em programação especial.');
  const old=loadSheet(h,scope,students);if(old.revision!==expected)throw Error('Frequência alterada em outra tela. Recarregue a lista.');
  if(!sameRoster(rows,students)||rows.some(r=>!validStatus(r.status)))throw Error('Lista de frequência incompleta ou inválida.');
  const record={scope:scopeCopy(scope),revision:expected+1,rows:rows.map(r=>({studentId:r.studentId,status:r.status}))};
  return validateState({version:1,records:[...h.records.filter(r=>identity(r.scope)!==identity(scope)),record]});
 }
 function validatePackage(p){
  if(!p||p.format!=='eduqr-connect'||p.version!==1||p.kind!=='attendance'||!validScope(p.scope)||!Array.isArray(p.rows)||!p.rows.length||p.rows.length>1000)throw Error('Pacote de frequência inválido.');
  const ids=new Set(),regs=new Set();
  const rows=p.rows.map(r=>{
   if(!r||!clean(r.studentId,100)||ids.has(r.studentId)||!clean(r.name,250)||typeof r.registration!=='string'||r.registration&&!clean(r.registration,100)||r.registration&&regs.has(r.registration)||!['present','absent'].includes(r.status))throw Error('Frequência, matrícula ou estudante inválido.');
   ids.add(r.studentId);if(r.registration)regs.add(r.registration);return {studentId:r.studentId,name:r.name,registration:r.registration,status:r.status};
  });
  return {format:p.format,version:1,kind:'attendance',scope:scopeCopy(p.scope),rows};
 }
 function prepare(h,scope,students,calendar,forecast){
  checkScope(scope,calendar,forecast);const sheet=loadSheet(h,scope,students);
  if(!sheet.revision||sheet.rows.some(r=>r.status==='pending'))throw Error('Salve a frequência completa. Nenhum estudante pode ficar não lançado no arquivo.');
  return validatePackage({format:'eduqr-connect',version:1,kind:'attendance',scope,rows:sheet.rows});
 }
 function markPendingPresent(rows,confirmed){if(confirmed!==true)throw Error('Confirme explicitamente que os estudantes pendentes estavam presentes.');if(!Array.isArray(rows)||!rows.length||rows.length>1000||rows.some(r=>!r||!validStatus(r.status)))throw Error('Lista de frequência inválida.');return rows.map(r=>({...r,status:r.status==='pending'?'present':r.status}))}
 function summary(rows){return rows.reduce((a,r)=>{a.total++;a[r.status]++;if(!r.registration)a.missing++;return a},{total:0,present:0,absent:0,pending:0,missing:0})}
 function key(owner){if(!clean(owner,150))throw Error('Conta não identificada.');return 'eduqr-connect-attendance:2027:'+owner}
 function load(storage,owner){const raw=storage.getItem(key(owner));return raw===null?empty():validateState(JSON.parse(raw))}
 function save(storage,owner,h){const v=validateState(h);storage.setItem(key(owner),JSON.stringify(v));return v}
 return {empty,validateState,roster,checkScope,sameScope,loadSheet,saveSheet,validatePackage,prepare,summary,markPendingPresent,key,load,save,label};
});
