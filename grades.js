(()=>{'use strict';
const $=id=>document.getElementById(id), R=GradeRules, say=s=>$('status').textContent=s;
let client,user,context=null,rows=[],busy=false,changed=false;
const controls=['class','subject','period'];
const schoolDate=SchoolCalendar.date(),schoolYear=Number(schoolDate.slice(0,4));
$('period').value='1';

function remember(){
 if(!user)return;
 try{
  const fields=Object.fromEntries(controls.map(id=>[id,$(id).value]));
  fields.year=String(schoolYear);
  if(context?.legacyCount)fields.count=String(context.legacyCount);
  sessionStorage.setItem('eduqr-notas-ui:'+user.id,JSON.stringify({fields,loaded:!!context,bimestreDefault:1}));
 }catch{}
}

function restoreUI(){
 try{
  const saved=JSON.parse(sessionStorage.getItem('eduqr-notas-ui:'+user.id)||'null');
  const fields=saved?.fields;
  if(!fields)return false;
  const sameYear=Number(fields.year)===schoolYear;
  for(const id of controls)if(typeof fields[id]==='string'&&(id!=='period'||(sameYear&&saved.bimestreDefault===1&&fields.period)))$(id).value=fields[id];
  return sameYear&&saved.bimestreDefault===1&&saved.loaded===true;
 }catch{return false}
}

let classes=[],classState={};
// UI-only tabs: the existing period value remains the sole source of truth.
let lastBim='1';
const gradePeriodButtons=[...document.querySelectorAll('[data-grade-period]')];
const gradeTabButtons=[$('gradeTabBim'),$('gradeTabAnnual'),...gradePeriodButtons];
function markGradeButton(button,active){button.setAttribute('aria-pressed',String(active));button.classList.toggle('secondary',!active)}
function syncGradeTabs(){
 const period=$('period').value,annual=period==='annual';
 if(['1','2','3','4'].includes(period))lastBim=period;
 markGradeButton($('gradeTabBim'),!annual);markGradeButton($('gradeTabAnnual'),annual);
 $('gradeBimPanel').hidden=annual;$('loadReport').hidden=!annual;
 $('load').textContent=annual?'Carregar anual / prova final':'Carregar turma';
 for(const button of gradePeriodButtons)markGradeButton(button,!annual&&button.dataset.gradePeriod===period);
}
function selectGradePeriod(period){
 if(busy||$('period').value===period)return;
 $('period').value=period;
 $('period').dispatchEvent(new Event('change',{bubbles:true}));
}
$('gradeTabBim').onclick=()=>selectGradePeriod(lastBim);
$('gradeTabAnnual').onclick=()=>selectGradePeriod('annual');
for(const button of gradePeriodButtons)button.onclick=()=>selectGradePeriod(button.dataset.gradePeriod);

async function refreshClasses(){
 const chosen=$('class').value;
 classState=await EduQRClasses.stateCloud(client,user.id);
 classes=EduQRClasses.list(classState,user.id);
 $('class').replaceChildren(new Option('Selecione',''),...classes.map(t=>new Option(t,t)));
 if(classes.includes(chosen))$('class').value=chosen;
}
function linkedSubject(){if(user)EduQRClasses.selectSubject($('subject'),classState,user.id,$('class').value,$('subject').value)}
$('class').replaceChildren(new Option('Selecione',''),...classes.map(t=>new Option(t,t)));
const clone=x=>JSON.parse(JSON.stringify(x));
function lock(v){busy=v;for(const id of [...controls,'load','save','publish','unpublish','clearGrades','exportGrades','loadReport','printReport'])$(id).disabled=v;for(const button of gradeTabButtons)button.disabled=v;for(const x of $('body').querySelectorAll('input'))x.disabled=v||x.dataset.locked==='1'}
function clear(){context=null;rows=[];changed=false;$('sheet').hidden=true;$('reportSheet').hidden=true;$('reportBody').replaceChildren();$('body').replaceChildren()}
function invalidate(){if(changed&&!confirm('Descartar alterações não salvas desta tela?')){if(context){$('class').value=context.turma;$('subject').value=context.subject;$('period').value=context.period}return}clear()}
controls.forEach(id=>$(id).addEventListener('change',()=>{invalidate();if(id==='class')linkedSubject();syncGradeTabs();remember()}));window.addEventListener('pagehide',remember);
window.addEventListener('beforeunload',e=>{if(changed){e.preventDefault();e.returnValue=''}});
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
function cell(tr,text){const d=el('td',text);tr.append(d);return d}
function makeInput(tr,read,change,label,disabled=false){
 const d=cell(tr),input=el('input');
 input.type='number';
 input.min='0';
 input.max='10';
 input.step='any';
 input.inputMode='decimal';
 input.value=read()??'';
 input.setAttribute('aria-label',label);
 input.dataset.locked=disabled?'1':'0';
 input.disabled=disabled;

 function display(){
  const value=read();
  if(value==null)input.value='';
  else if(R.valid(value))input.value=R.round(value).toFixed(1);
 }
 input.onfocus=()=>{
  const value=read();
  if(R.valid(value)&&value!==R.round(value))input.value=String(value);
 };
 input.oninput=()=>{
  change(R.parse(input.value));
  changed=true;
  refresh();
 };
 input.onblur=display;
 display();
 d.append(input);
 return input;
}
function config(){
 const turma=$('class').value,subject=EduQRClasses.subject(classState,user.id,turma)||$('subject').value.trim(),period=$('period').value;
 if(!classes.includes(turma)||!subject||subject.length>100||!['1','2','3','4','annual'].includes(period))throw Error('Selecione turma, disciplina e período.');
 return {year:schoolYear,turma,subject,period,count:3,legacyCount:3};
}
async function load(){if(busy)return;if(changed&&!confirm('Descartar alterações não salvas?'))return;clear();try{lock(true);say('Carregando dados sincronizados...');await refreshClasses();const c=config();const list=EduQRSchool.students(classState,user.id).filter(s=>s.turma===c.turma).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));const by=new Map();for(let i=0;i<list.length;i+=100){const g=await client.from('eduqr_grades').select('student_id,draft,published,revision').eq('owner',user.id).eq('year',c.year).eq('subject',c.subject).in('student_id',list.slice(i,i+100).map(s=>s.id));if(g.error)throw g.error;for(const x of g.data)by.set(x.student_id,x)}context=c;rows=list.map(s=>{const stored=by.get(s.id);return {s,stored,draft:clone(stored?.draft||{}),dirty:false}});if(c.period!=='annual'&&!R.usesEnteredGrades(c.year)){
 const counts=new Set(rows.map(row=>row.draft[c.period]?.count??row.stored?.published?.[c.period]?.count).filter(count=>[2,3].includes(count)));
 if(counts.size===1)c.legacyCount=[...counts][0];
}render();say('Turma carregada. '+rows.length+' estudante(s).')}catch(e){clear();say('Não foi possível carregar. '+(e.message||'')+' Verifique a migração grades-migration.sql e a sincronização dos estudantes.')}finally{lock(false);remember()}}
function render(){const c=context;$('sheet').hidden=false;$('heading').textContent=c.turma+' · '+c.subject+' · '+c.year+' · '+(c.period==='annual'?'Anual':c.period+'º bimestre');const h=el('tr');const titles=c.period==='annual'?['Estudante','1º','2º','3º','4º','MQB','Prova final','MPA','Situação pedagógica','Publicação']:['Estudante',...Array.from({length:c.count},(_,i)=>['Av. '+(i+1),'Rec. '+(i+1)]).flat(),'Média','Publicação'];titles.forEach(t=>h.append(el('th',t)));$('head').replaceChildren(h);$('body').replaceChildren();
 for(const row of rows){
  const tr=el('tr');
  cell(tr,row.s.nome);
  if(c.period==='annual'){
   for(const k of ['1','2','3','4'])cell(tr,R.fmt(R.bim(row.draft[k],c.year)));
   row.mean=cell(tr);
   const mean=R.annual(row.draft,c.year);
   makeInput(tr,()=>row.draft.final,v=>{row.draft.final=v;row.dirty=true},'Prova final de '+row.s.nome,mean===null||mean>=6);
   row.final=cell(tr);
   row.outcome=cell(tr);
  }else{
   const storedBlock=row.draft[c.period];
   const count=R.usesEnteredGrades(c.year)?c.count:storedBlock?.count??row.stored?.published?.[c.period]?.count??c.legacyCount;
   const block=R.assessmentBlock(storedBlock,count,c.year);
   for(let i=0;i<c.count;i++){
    const entry=block?.ex[i];
    const enabled=!!entry;
    const set=(key,value)=>{entry[key]=value;row.draft[c.period]=block;row.dirty=true};
    makeInput(tr,()=>entry?.n,value=>{
     set('n',value);
     const allowed=R.valid(value)&&value<6;
     if(!allowed){entry.r=null;recovery.value=''}
     recovery.dataset.locked=allowed?'0':'1';
     recovery.disabled=!allowed;
    },'Avaliação '+(i+1)+' de '+row.s.nome,!enabled);
    const recovery=makeInput(tr,()=>entry?.r,value=>set('r',value),'Recuperação '+(i+1)+' de '+row.s.nome,!R.valid(entry?.n)||entry.n>=6);
   }
   row.mean=cell(tr);
  }
  row.pub=cell(tr);
  $('body').append(tr);
 }
 refresh();
}
function refresh(){if(!context)return;let incomplete=0,below=0;for(const row of rows){const m=context.period==='annual'?R.annual(row.draft,context.year):R.bim(row.draft[context.period],context.year);row.mean.textContent=R.fmt(m);row.mean.className=m!==null&&m<6?'warn':'';if(m===null)incomplete++;else if(m<6)below++;if(row.final){const o=R.outcome(row.draft,context.year);row.final.textContent=R.fmt(o.final);row.outcome.textContent=o.status+(o.need!==null&&o.need>0&&o.final===null?' · Meta final: '+(o.need>10?'acima de 10':R.fmt(o.need)):'')}row.pub.textContent=row.stored?.published?'Publicado'+(row.dirty||JSON.stringify(row.stored.draft)!==JSON.stringify(row.stored.published)?' · revisão pendente':''):'Não publicado'}$('summary').textContent=rows.length+' estudante(s) · '+incomplete+' médias incompletas · '+below+' abaixo de 6,0.';if(context.period==='annual')renderReport()}
function validDraft(d){return Object.entries(d).every(([k,b])=>k==='final'?b===null||R.valid(b):['1','2','3','4'].includes(k)&&[2,3].includes(b?.count)&&Array.isArray(b.ex)&&b.ex.length===b.count&&b.ex.every(e=>(e.n===null||R.valid(e.n))&&(e.r===null||R.valid(e.r)&&R.valid(e.n)&&e.n<6)))}
async function write(row,mode){const c=context,stored=row.stored;const key={owner:user.id,student_id:row.s.id,year:c.year,subject:c.subject};let result;if(mode==='save'){if(!row.dirty)return;const draft=clone(row.draft);if(stored)result=await client.from('eduqr_grades').update({draft,revision:stored.revision+1}).match({...key,revision:stored.revision}).select('student_id,draft,published,revision').maybeSingle();else result=await client.from('eduqr_grades').insert({...key,draft}).select('student_id,draft,published,revision').single()}else{if(!stored)return;result=await client.from('eduqr_grades').update({published:mode==='publish'?stored.draft:null,revision:stored.revision+1}).match({...key,revision:stored.revision}).select('student_id,draft,published,revision').maybeSingle()}if(result.error)throw result.error;if(!result.data)throw Error('Conflito de edição em '+row.s.nome+'. Recarregue a turma antes de tentar novamente.');row.stored=result.data;row.dirty=false}
async function action(mode){if(busy||!context)return;if(mode!=='save'&&changed){say('Salve os rascunhos antes de publicar ou retirar publicação.');return}const active=rows.filter(r=>mode==='save'?r.dirty:!!r.stored);if(!active.length){say('Nenhuma alteração disponível.');return}if(mode==='save'&&active.some(r=>!validDraft(r.draft))){say('Confira as notas: somente valores de 0 a 10; recuperação vinculada à avaliação inferior a 6.');return}if(mode!=='save'&&!confirm((mode==='publish'?'Publicar todos os bimestres e prova final já salvos de ':'Retirar todas as notas publicadas de ')+active.length+' estudante(s) desta turma, disciplina e ano?'))return;lock(true);let done=0;try{for(const row of active){await write(row,mode);done++}say(done+' registro(s) '+(mode==='save'?'salvo(s) como rascunho':mode==='publish'?'publicado(s)':'com publicação retirada')+'.')}catch(e){say('Operação interrompida após '+done+' registro(s). '+(e.message||'Erro de conexão.'))}finally{changed=rows.some(r=>r.dirty);refresh();lock(false)}}
function clearGrades(){if(busy||!context)return;const c=context,annual=c.period==='annual';const active=rows.filter(row=>annual?row.draft.final!=null:row.draft[c.period]?.ex?.some(e=>e.n!=null||e.r!=null));if(!active.length){say('Não há notas preenchidas neste período.');return}const label=annual?'provas finais':('avaliações e recuperações do '+c.period+'º bimestre');if(!confirm('Limpar todas as '+label+' de '+active.length+' estudante(s) em '+c.turma+' · '+c.subject+' · '+c.year+'? Outros períodos e notas publicadas serão preservados. A limpeza só será gravada ao clicar em Salvar rascunhos.'))return;for(const row of active){if(annual)row.draft.final=null;else delete row.draft[c.period];row.dirty=true}changed=true;render();say('Notas limpas nesta tela. Clique em Salvar rascunhos para confirmar a gravação. As notas publicadas não foram alteradas.')}
function exportGrades(){if(busy||!user||!context)return;if(!rows.length){say('Não há estudantes para exportar.');return}if(rows.some(r=>!validDraft(r.draft))){say('Confira as notas inválidas antes de exportar.');return}if(changed&&!confirm('Exportar as notas exibidas, incluindo alterações ainda não salvas?'))return;try{const bytes=GradeExport.workbook(context,rows),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=el('a');a.href=url;a.download=GradeExport.filename(context);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);say('Planilha Excel exportada: '+rows.length+' estudante(s).'+(changed?' Inclui alterações ainda não salvas.':''))}catch(e){say('Não foi possível exportar: '+(e.message||e))}}
function renderReport(){if(!context||context.period!=='annual')return;const values=GradeReport.data(rows,context.year),counts=GradeReport.summary(values);$('reportHeading').textContent=context.turma+' · '+context.subject+' · '+context.year;$('reportHead').replaceChildren();const tr=el('tr');values[0].forEach(v=>tr.append(el('th',v)));$('reportHead').append(tr);$('reportBody').replaceChildren();for(const row of values.slice(1)){const tr=el('tr');row.forEach((v,i)=>{const td=cell(tr,i===0||i===8?v:R.fmt(v));if(i===8)td.className=v==='Aprovado'?'passed':v==='Reprovado'?'failed':'warn'});$('reportBody').append(tr)}$('reportSummary').textContent=rows.length+' estudante(s) · '+counts.Aprovado+' aprovado(s) · '+counts.Reprovado+' reprovado(s) · '+counts['Prova final pendente']+' prova(s) final(is) pendente(s) · '+counts['Notas incompletas']+' com notas incompletas.';$('reportSheet').hidden=false}
$('loadReport').onclick=async()=>{if(busy||!user)return;if(changed){say('Salve os rascunhos antes de abrir o boletim.');return}$('period').value='annual';syncGradeTabs();await load();if(context?.period==='annual'){$('reportSheet').scrollIntoView({block:'start'})}};
function printReport(){if(busy||!user||!context||context.period!=='annual'||$('reportSheet').hidden)return;if(!rows.length){say('Não há estudantes para imprimir.');return}if(rows.some(r=>!validDraft(r.draft))){say('Confira as notas inválidas antes de imprimir.');return}if(changed&&!confirm('Imprimir o boletim incluindo alterações ainda não salvas?'))return;const previous=document.title;document.title=GradeReport.filename(context).replace(/\.xlsx$/,'');$('reportPrintNote').textContent='Emitido em '+new Date().toLocaleDateString('pt-BR')+' · Resultado por disciplina. Confira no sistema oficial da rede.'+(changed?' · Inclui alterações não salvas.':'');document.body.classList.add('print-report');const cleanup=()=>{document.body.classList.remove('print-report');document.title=previous;window.removeEventListener('afterprint',cleanup)};window.addEventListener('afterprint',cleanup);try{window.print()}catch(e){cleanup();say('Não foi possível abrir a impressão: '+(e.message||e))}}
$('printReport').onclick=printReport;

$('exportGrades').onclick=exportGrades;$('clearGrades').onclick=clearGrades;$('load').onclick=load;$('save').onclick=()=>action('save');$('publish').onclick=()=>action('publish');$('unpublish').onclick=()=>action('unpublish');
(async()=>{try{const c=window.EDUQR_CONFIG;client=window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const {data,error}=await client.auth.getUser();if(error||!data.user)throw Error('Entre primeiro no portal do professor.');user=data.user;await refreshClasses();EduQRSubjects.configure($('subject'),user.id);$('controls').hidden=false;say('Sessão autenticada. Selecione os filtros.');const resume=restoreUI();syncGradeTabs();linkedSubject();if(resume&&$('subject').value&&classes.includes($('class').value))await load();client.auth.onAuthStateChange((event,session)=>{if(!session||session.user.id!==user.id){clear();$('controls').hidden=true;say('Sessão encerrada. Volte ao portal do professor.')}})}catch(e){say(e.message||'Acesso indisponível.')}})();
})();
