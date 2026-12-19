/* Backup completo 7.0.1: notas existentes nunca são sobrescritas na recuperação. */
let backupBusy=false;
function settings(){$('view').innerHTML='<section><h2>Configurações</h2><button onclick="trashView()">Lixeira</button><p><small>Recuperar estudantes e atividades excluídos.</small></p><button onclick="backup()">Backup e restauração</button><p><small>Exportar atividades, estudantes, lixeira e notas; recuperar cópias.</small></p>'+schoolSettings()+'<hr><h3>Informações do sistema</h3><p><strong>'+EduQRBrand.name+'</strong><br><small>Versão '+EduQRBrand.version+'</small><br>ECIT Gertrudes Leite</p><small>Controle de atividades e notas.</small></section>'}
function schoolSettings(){
 if(user?.id!==EduQRClasses.admin)return '';
 const active=EduQRSchool.get(user.id).active;
 return '<hr><h3>Cadastro da escola</h3><p><small>Os professores consultam as turmas e estudantes cadastrados neste perfil. O mesmo cartão abre todas as disciplinas no portal.</small></p>'+
  (active?'<p>Cadastro compartilhado ativo.</p><button class="alt" id="schoolSwitch" onclick="configureSchool(true)">Vincular matrículas antigas</button>':
   '<button id="schoolSwitch" onclick="configureSchool(false)">Ativar cadastro compartilhado</button>');
}
async function configureSchool(reconcile){
 if(user?.id!==EduQRClasses.admin||!client||!navigator.onLine||busy||dirty){
  msg('Sincronize o cadastro antes de configurar o acesso dos professores.');return;
 }
 if(!reconcile&&!confirm('Ativar o cadastro compartilhado? Todos os professores autorizados verão as turmas e alunos deste perfil e continuarão gravando seus próprios registros.'))return;
 const button=$('schoolSwitch');
 if(!button||button.disabled)return;
 button.disabled=true;
 try{
  const {data,error}=await client.rpc(reconcile?'eduqr_school_reconcile':'eduqr_school_activate');
  if(error)throw Error(EduQRSchool.missing(error)?'A atualização do banco ainda precisa ser aplicada.':error.message);
  await EduQRSchool.load(client,user.id);
  if(page==='Configurações')settings();
  msg('Cadastro da escola ativo. '+Number(reconcile?data:data.linked)+' matrícula(s) antiga(s) vinculada(s).');
 }catch(e){msg(e.message||'Não foi possível configurar o cadastro.')}
 finally{button.disabled=false}
}
function backup(){$('view').innerHTML='<section><h2>Backup e restauração</h2><button class="alt" onclick="settings()">Voltar</button><p>Guarde o arquivo em local protegido: contém dados pessoais e notas. Não inclui senhas ou códigos de acesso.</p><button onclick="exportFullBackup()">Exportar backup completo</button>'+(sharedSchool()?'':'<label>Restaurar backup JSON</label><input type="file" id="file" accept=".json,application/json"><p><small>Estudantes e atividades: substituição mediante confirmação. Notas: recuperação de registros ausentes, sem sobrescrever os atuais. Arquivos antigos não alteram as notas.</small></p><button onclick="restore()">Restaurar</button>')+'</section>'}
async function getGradeRows(owner){const rows=[];for(let i=0;;i+=200){const q=await client.from('eduqr_grades').select('student_id,year,subject,draft,published').eq('owner',owner).order('student_id').order('year').order('subject').range(i,i+199);if(q.error)throw q.error;rows.push(...q.data);if(q.data.length<200)return rows}}
async function exportFullBackup(){if(backupBusy||!user||!client)return;backupBusy=true;try{const owner=user.id, state=JSON.parse(JSON.stringify(db));if(!navigator.onLine)throw Error('Conecte-se à internet para incluir as notas.');const grades=await getGradeRows(owner);if(user?.id!==owner)throw Error('Sessão alterada.');download('EduQR-backup-completo-'+today()+'.json',JSON.stringify({format:'eduqr-backup',version:2,owner,createdAt:new Date().toISOString(),state,grades}),'application/json');msg('Backup exportado: '+grades.length+' registro(s) de notas.')}catch(e){msg('Não foi possível exportar o backup completo. '+e.message)}finally{backupBusy=false}}
function validGradePayload(d){return d&&typeof d==='object'&&!Array.isArray(d)&&Object.entries(d).every(([k,b])=>k==='final'?b===null||GradeRules.valid(b):['1','2','3','4'].includes(k)&&[2,3].includes(b?.count)&&Array.isArray(b.ex)&&b.ex.length===b.count&&b.ex.every(e=>e&& (e.n===null||GradeRules.valid(e.n))&&(e.r===null||GradeRules.valid(e.r)&&GradeRules.valid(e.n)&&e.n<6)))}
function validGradeRows(rows){return Array.isArray(rows)&&rows.every(g=>g&&typeof g.student_id==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(g.student_id)&&Number.isInteger(g.year)&&g.year>=2000&&g.year<=2100&&typeof g.subject==='string'&&g.subject.trim()&&g.subject.length<=100&&validGradePayload(g.draft)&&(g.published===null||validGradePayload(g.published)))&&new Set(rows.map(g=>JSON.stringify([g.student_id,g.year,g.subject]))).size===rows.length}
async function restore(){if(backupBusy||!user||sharedSchool())return;backupBusy=true;try{const f=$('file')?.files[0];if(!f)return;const raw=JSON.parse(await f.text()),full=raw?.format==='eduqr-backup',d=full?raw.state:raw,owner=user.id;if(d&&d.lessons===undefined&&db.lessons!==undefined)d.lessons=db.lessons;if(!validateBackup(d,turmas)||full&&(raw.version!==2||raw.owner!==owner||!validGradeRows(raw.grades)))throw Error('Arquivo inválido ou de outra conta.');if(!navigator.onLine||busy||dirty)throw Error('Sincronize os dados atuais antes de restaurar.');if(!confirm('Restaurar estudantes, atividades, registro de aulas (quando incluído) e lixeira desta cópia? Os dados atuais desse módulo serão substituídos. Notas existentes serão preservadas; notas ausentes serão recuperadas como rascunho, sem publicação automática.'))return;const before=JSON.stringify(db),rev=revision;const grades=full?raw.grades:[];const q=await client.rpc('eduqr_restore_backup',{p_revision:rev,p_state:d,p_grades:grades});if(q.error)throw q.error;if(!q.data||user?.id!==owner)throw Error('Restauração não confirmada.');if(JSON.stringify(db)!==before||dirty){msg('Cópia restaurada online, mas há alterações locais concorrentes. Sincronize e confira os conflitos.');return}db=d;revision=q.data.revision;base=JSON.parse(JSON.stringify(d));localStorage.setItem(activeKey,JSON.stringify(db));localStorage.setItem(activeKey+':base',JSON.stringify(base));localStorage.setItem(activeKey+':rev',String(revision));localStorage.removeItem(activeKey+':dirty');dirty=false;settings();msg('Backup restaurado. '+q.data.inserted+' registro(s) de notas recuperados como rascunho. '+q.data.skipped+' já existentes preservados.')}catch(e){msg('Restauração não concluída: '+e.message)}finally{backupBusy=false}}
