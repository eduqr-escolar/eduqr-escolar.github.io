/* Offline migration audit. No network, storage or database writes. */
const EduQR73FullAudit=(()=>{
 function validGradePayload(d){return d&&typeof d==='object'&&!Array.isArray(d)&&Object.entries(d).every(([k,b])=>k==='final'?b===null||GradeRules.valid(b):['1','2','3','4'].includes(k)&&[2,3].includes(b?.count)&&Array.isArray(b.ex)&&b.ex.length===b.count&&b.ex.every(e=>e&& (e.n===null||GradeRules.valid(e.n))&&(e.r===null||GradeRules.valid(e.r)&&GradeRules.valid(e.n)&&e.n<6)))}
function validGradeRows(rows){return Array.isArray(rows)&&rows.every(g=>g&&typeof g.student_id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(g.student_id)&&Number.isInteger(g.year)&&g.year>=2000&&g.year<=2100&&typeof g.subject==='string'&&g.subject.trim()&&g.subject.length<=100&&validGradePayload(g.draft)&&(g.published===null||validGradePayload(g.published)))&&new Set(rows.map(g=>JSON.stringify([g.student_id,g.year,g.subject]))).size===rows.length}
 const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
 const canon=v=>Array.isArray(v)?v.map(canon):obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
 const equal=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
 function audit(input){
  const issues=[],counts={students:0,activities:0,records:0,enrollments:0,grades:0,published:0,exams:0,examResults:0,portalCodes:0};
  const issue=(section,reason)=>issues.push({section,reason});
  if(!obj(input))throw Error('Informe as fontes da auditoria');
  const {owner,backup,examBackup,portalRows,enrollments,turmas,years,subjects,expectedCounts}=input;
  if(!uuid(owner))issue('Identidade','UUID original do administrador inválido');
  if(!obj(backup)||backup.format!=='eduqr-backup'||backup.version!==2||backup.owner!==owner||!obj(backup.state))issue('Backup','Backup completo 7.2 ausente, inválido ou de outra conta');
  if(!Array.isArray(turmas)||!turmas.length||!Array.isArray(subjects)||!subjects.length||subjects.some(s=>typeof s!=='string'||!s.trim())||new Set(subjects).size!==subjects.length)issue('Catálogo','Turmas e disciplinas confirmadas são obrigatórias');
  const classes=Array.isArray(turmas)?turmas:[],catalog=new Set(Array.isArray(subjects)?subjects:[]);
  const state=backup?.state;let base=null;
  if(obj(state)&&Array.isArray(enrollments)){
   try{base=EduQR73EnrollmentAudit.audit(state,classes,years,enrollments);if(!base.ready)for(const x of base.issues)issue('Matrículas/atividades',x.reason);Object.assign(counts,base.counts)}catch{issue('Matrículas/atividades','Estrutura inválida')}
  }else issue('Matrículas/atividades','Estado ou vínculos anuais ausentes');
  const students=new Set(Array.isArray(state?.students)?state.students.map(s=>s.id):[]);
  const enrollment=new Map(Array.isArray(enrollments)?enrollments.filter(e=>obj(e)).map(e=>[JSON.stringify([e.id,e.year]),e.turma]):[]);
  const hasYear=(id,year)=>classes.includes(enrollment.get(JSON.stringify([id,year])));
  if(Array.isArray(state?.students)){
   for(const s of state.students)if(!Array.isArray(enrollments)||!enrollments.some(e=>e?.id===s.id))issue('Matrículas','Estudante ativo sem matrícula anual confirmada');
   for(const a of [...(Array.isArray(state.activities)?state.activities:[]),...Object.values(state.trash||{}).filter(e=>e?.kind==='activity').map(e=>e.item)])if(!catalog.has(a?.disciplina))issue('Atividades','Disciplina não cadastrada');
  }
  if(!validGradeRows(backup?.grades))issue('Notas','Registros inválidos ou duplicados');
  else{counts.grades=backup.grades.length;counts.published=backup.grades.filter(g=>g.published!==null).length;for(const g of backup.grades){if(!students.has(g.student_id)||!hasYear(g.student_id,g.year))issue('Notas','Registro sem estudante e matrícula anual compatíveis');if(!catalog.has(g.subject))issue('Notas','Disciplina não cadastrada')}}
  try{
   const normalized=ExamBackup.validate(examBackup,owner);counts.exams=normalized.length;
   for(let i=0;i<normalized.length;i++){const row=normalized[i],raw=examBackup.exams[i],c=row.config;if(!classes.includes(c.turma)||!catalog.has(c.subject))issue('Provas','Turma ou disciplina não cadastrada');for(const [id,result] of Object.entries(row.results)){counts.examResults++;if(!students.has(id)||enrollment.get(JSON.stringify([id,c.year]))!==c.turma)issue('Provas','Resultado sem matrícula compatível');if(!equal(raw.results[id],result))issue('Provas','Resultado diverge do recálculo; preservar original e revisar')}} 
  }catch{issue('Provas','Backup separado ausente, inválido ou de outra conta')}
  if(!Array.isArray(portalRows))issue('Portal','Inventário protegido de hashes ausente');
  else{counts.portalCodes=portalRows.length;const seen=new Set();for(const row of portalRows){if(!obj(row)||row.owner!==owner||!students.has(row.student_id)||typeof row.code_hash!=='string'||!/^[0-9a-f]{64}$/.test(row.code_hash)||seen.has(row.student_id)){issue('Portal','Vínculo de código inválido, duplicado ou sem estudante ativo');continue}seen.add(row.student_id)}}
  // Independently confirmed inventory is mandatory. Empty backup is not evidence of completeness.
  const keys=['students','activities','records','grades','published','exams','examResults','portalCodes','enrollments'];
  if(!obj(expectedCounts))issue('Inventário','Contagens independentes da origem obrigatórias');
  else for(const k of keys)if(!Number.isInteger(expectedCounts[k])||expectedCounts[k]<0||expectedCounts[k]!==counts[k])issue('Inventário','Contagem divergente: '+k);
  // Do not return any names, grade payloads, hashes or candidate for import.
  return {ready:issues.length===0,counts,issues};
 }
 function compare(source,target){
  const a=audit(source),b=audit(target),issues=[];
  if(!a.ready||!b.ready)return {ready:false,issues:[{section:'Comparação',reason:'Origem ou destino não passou na auditoria'}]};
  if(source.owner!==target.owner)issues.push({section:'Identidade',reason:'UUID do administrador mudou'});
  const ordered=(rows,key)=>rows.slice().sort((x,y)=>String(key(x)).localeCompare(String(key(y))));
  // Normalize year only via the explicit plan; compare all other source content.
  const state=x=>EduQR73Migration.plan(x.backup.state,x.turmas,x.years).candidate;
  const normalizedState=x=>{const s=state(x);return {...s,students:ordered(s.students,r=>r.id),activities:ordered(s.activities,r=>r.id)}};
  for(const [section,left,right] of [
   ['Cadastro e atividades',normalizedState(source),normalizedState(target)],
   ['Matrículas',ordered(source.enrollments,e=>JSON.stringify([e.id,e.year])),ordered(target.enrollments,e=>JSON.stringify([e.id,e.year]))],
   ['Notas',ordered(source.backup.grades,g=>JSON.stringify([g.student_id,g.year,g.subject])),ordered(target.backup.grades,g=>JSON.stringify([g.student_id,g.year,g.subject]))],
   ['Provas',ordered(source.examBackup.exams,e=>e.id),ordered(target.examBackup.exams,e=>e.id)],
   ['Portal',ordered(source.portalRows,p=>p.student_id),ordered(target.portalRows,p=>p.student_id)]
  ])if(!equal(left,right))issues.push({section,reason:'Conteúdo diferente da origem; revisão necessária'});
  return {ready:issues.length===0,issues};
 }
 return {audit,compare};
})();