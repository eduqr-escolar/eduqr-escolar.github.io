/* Alpha 6 cloud adapter. Requires approved migration, authenticated teacher, no automatic publication. */
const ExamCloud=(()=>{
 let client=null,owner=null;
 const clone=v=>JSON.parse(JSON.stringify(v));
 async function connect(){const c=window.EDUQR_CONFIG;if(!c?.url||!c?.key||!window.supabase)throw Error('Configuração indisponível.');client=window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const {data,error}=await client.auth.getUser();if(error||!data.user)throw Error('Entre primeiro no EduQR.');owner=data.user.id;return owner}
 async function auth(){if(!client||!owner)throw Error('Sessão indisponível.');const {data,error}=await client.auth.getUser();if(error||data.user?.id!==owner)throw Error('Sessão alterada. Reabra a página.');return owner}
 async function load(c){
  const id=await auth(),state=await EduQRClasses.stateCloud(client,id);
  const students=(typeof EduQRSchool==='undefined'?(state.students||[]):EduQRSchool.students(state,id)).filter(s=>s.turma===c.turma).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
  if(!students.length)throw Error('Nenhum estudante sincronizado nesta turma.');
  // Match the grade-sheet query: scope to the selected roster as well as owner, year and subject.
  const by=new Map();
  for(let i=0;i<students.length;i+=100){
   const g=await client.from('eduqr_grades').select('student_id,draft,published,revision').eq('owner',id).eq('year',c.year).eq('subject',c.subject).in('student_id',students.slice(i,i+100).map(s=>s.id));
   if(g.error)throw g.error;
   for(const x of g.data)by.set(x.student_id,x);
  }
  await auth();
  return students.map(s=>({s:{id:s.id,nome:s.nome,turma:s.turma},draft:clone(by.get(s.id)?.draft||{}),stored:by.get(s.id)||null}));
 }
 async function saveExam(exam,results,revision){const id=await auth();const payload={config:clone(exam),results:Object.fromEntries(results),updated_at:new Date().toISOString()};let q;if(revision==null)q=await client.from('eduqr_exams').insert({owner:id,id:exam.id,...payload}).select('revision').single();else q=await client.from('eduqr_exams').update({...payload,revision:revision+1}).match({owner:id,id:exam.id,revision}).select('revision').maybeSingle();if(q.error)throw q.error;if(!q.data)throw Error('Conflito no histórico. Recarregue antes de salvar.');return q.data.revision}
 async function history(){const id=await auth();const q=await client.from('eduqr_exams').select('id,config,revision,updated_at').eq('owner',id).order('updated_at',{ascending:false}).limit(100);if(q.error)throw q.error;return q.data}
 async function restore(examId){const id=await auth();const q=await client.from('eduqr_exams').select('id,config,results,revision,notes_launched_at').match({owner:id,id:examId}).single();if(q.error)throw q.error;return q.data}
 async function recordNotesLaunch(id,packet,c){
  await auth();let q=client.from('eduqr_exams').update({notes_launched_at:new Date().toISOString()}).eq('owner',id).eq('id',packet.examId).eq('config->>turma',c.turma).eq('config->>subject',c.subject).eq('config->>year',String(c.year)).eq('config->>slot',packet.slot);
  if(packet.slot!=='f')q=q.eq('config->>period',packet.period);
  const out=await q.select('id').maybeSingle();if(out.error||out.data?.id!==packet.examId)throw Error('Não foi possível confirmar o contador de avaliações lançadas.');
 }
 async function apply(packet,c,confirmAssessment=false){
  if(packet.test!==false)throw Error('Arquivos fictícios não podem gravar notas reais.');
  const id=await auth(),rows=await load(c),plan=ExamTransfer.plan(packet,c,rows),done=[];let error=null;
  for(const x of plan){if(!x.draft)continue;const row=rows.find(r=>r.s.id===x.id),key={owner:id,student_id:x.id,year:c.year,subject:c.subject};let q;
   try{await auth();if(row.stored)q=await client.from('eduqr_grades').update({draft:x.draft,revision:row.stored.revision+1}).match({...key,revision:row.stored.revision}).select('revision').maybeSingle();else q=await client.from('eduqr_grades').insert({...key,draft:x.draft}).select('revision').single();if(q.error||!q.data)throw Error(q.error?.message||'Conflito de edição.');done.push(x.id);row.draft=clone(x.draft);row.stored={...row.stored,draft:clone(x.draft),revision:q.data.revision}}catch(e){error=e.message||'Falha ao salvar. Recarregue e confira.';break;}
  }
  let counterError=null,counterRecorded=false;
  // Confirmation now records the assessment only when at least one grade is saved or already equal.
  if(confirmAssessment===true&&(done.length||plan.some(x=>x.status==='Nota já igual')))try{await recordNotesLaunch(id,packet,c);counterRecorded=true;}catch(e){counterError=e.message;}
  return {plan,done,error,counterError,counterRecorded,rows};
 }

 async function allExams(){const id=await auth(),rows=[];for(let i=0;;i+=50){const q=await client.from('eduqr_exams').select('id,config,results').eq('owner',id).order('id').range(i,i+49);if(q.error)throw q.error;rows.push(...q.data);if(q.data.length<50)break;if(rows.length>=10000)throw Error('Limite de backup atingido.');}await auth();return rows}
 async function exportBackup(){const id=await auth(),exams=await allExams();return {format:'eduqr-exams-backup',version:1,owner:id,exams:ExamBackup.validate({format:'eduqr-exams-backup',version:1,owner:id,exams},id)}}
 async function previewBackup(p){const id=await auth(),rows=await allExams();return ExamBackup.plan(p,id,rows.map(x=>x.id))}
 async function importBackup(p){const id=await auth(),plan=await previewBackup(p);let inserted=0,skipped=plan.filter(x=>x.status==='preservada').length;for(const x of plan){if(x.status!=='recuperável')continue;try{await auth();const q=await client.from('eduqr_exams').insert({owner:id,...x.row});if(q.error){if(q.error.code==='23505'){skipped++;continue}throw q.error}inserted++}catch(e){return {inserted,skipped,error:e.message||String(e)}}}return {inserted,skipped,error:null}}
 async function classes(){const id=await auth();return EduQRClasses.cloud(client,id)}
 async function classState(){const id=await auth();return EduQRClasses.stateCloud(client,id)}
 async function listKeys(){const id=await auth(),rows=[];for(let i=0;;i+=100){const q=await client.from('eduqr_answer_keys').select('id,name,answers,revision,updated_at').eq('owner',id).order('id').range(i,i+99);if(q.error)throw q.error;rows.push(...q.data);if(q.data.length<100)break;}await auth();return rows.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.id.localeCompare(b.id))}
 function keyPayload(name,answers){name=String(name).trim();if(!name||name.length>120||!Array.isArray(answers)||answers.length<1||answers.length>50||!answers.every(a=>['A','B','C','D','E','*'].includes(a)))throw Error('Informe um nome e todas as respostas do gabarito.');return {name,answers:answers.slice(),updated_at:new Date().toISOString()}}
 async function saveKey(name,answers,previous=null){const id=await auth(),payload=keyPayload(name,answers);let q;if(previous)q=await client.from('eduqr_answer_keys').update({...payload,revision:previous.revision+1}).match({owner:id,id:previous.id,revision:previous.revision}).select('id,name,answers,revision,updated_at').maybeSingle();else q=await client.from('eduqr_answer_keys').insert({owner:id,...payload}).select('id,name,answers,revision,updated_at').single();if(q.error)throw q.error;if(!q.data)throw Error('Gabarito alterado em outro aparelho. Atualize a lista.');return q.data}
 async function deleteKey(previous){const id=await auth();const q=await client.from('eduqr_answer_keys').delete().match({owner:id,id:previous.id,revision:previous.revision}).select('id').maybeSingle();if(q.error)throw q.error;if(!q.data)throw Error('Gabarito alterado em outro aparelho. Atualize a lista.')}
 return {listKeys,saveKey,deleteKey,classState,classes,connect,load,saveExam,history,restore,apply,exportBackup,previewBackup,importBackup};
})();