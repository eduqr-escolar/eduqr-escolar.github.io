/* Read-only account-wide pedagogical overview. */
const EduQRSummary=(()=>{
 function calculate(state,classes){
  const students=Array.isArray(state.students)?state.students:[],activities=Array.isArray(state.activities)?state.activities:[],records=state.records||{},lessons=Array.isArray(state.lessons)?state.lessons:[];
  const byClass=new Map();for(const s of students){if(!byClass.has(s.turma))byClass.set(s.turma,new Set());byClass.get(s.turma).add(s.id)}
  let expected=0,done=0;for(const a of activities){const ids=byClass.get(a.turma);if(!ids)continue;expected+=ids.size;for(const id of ids)if(Object.hasOwn(records,a.id+'|'+id)&&records[a.id+'|'+id])done++}
  const lessonDone=lessons.reduce((n,r)=>n+(Array.isArray(r.classes)?r.classes.filter(c=>Object.hasOwn(r.checks||{},c)).length:0),0);
  return {classes:new Set(classes).size,students:new Set(students.map(s=>s.id)).size,activities:activities.length,expected,done,percent:expected?Math.round(100*done/expected):null,lessonDone};
 }
 async function correctedExams(client,owner){
  const auth=await client.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Sessão indisponível');
  let count=0;
  for(let i=0;;i+=50){const q=await client.from('eduqr_exams').select('id,results').eq('owner',owner).order('id').range(i,i+49);if(q.error)throw q.error;if(!Array.isArray(q.data))throw Error('Resposta inválida');count+=q.data.filter(r=>r.results&&Object.keys(r.results).length>0).length;if(q.data.length<50)break}
  return count;
 }
 return {calculate,correctedExams};
})();
if(typeof module!=='undefined')module.exports=EduQRSummary;
let summaryExamRequest=0;
function summaryMarkup(){return '<details id="pedagogicalSummary" class="noprint"><summary>Resumo pedagógico</summary><p class="summary-scope">Todos os registros da sua conta · todas as turmas e períodos</p><div class="summary-grid">'+[['classes','Turmas cadastradas','Painel'],['students','Estudantes cadastrados','Turmas'],['activities','Atividades cadastradas','Atividades'],['percent','Conclusão de atividades','Atividades'],['lessonDone','Aulas e registros realizados','Painel'],['exams','Avaliações com correção','Correção de provas']].map(([k,label,icon])=>'<div class="summary-tile summary-'+k+'">'+eduqrMenuIcon(icon)+'<strong id="summary-'+k+'">—</strong><span>'+label+'</span>'+(k==='percent'?'<small id="summary-detail"></small>':k==='lessonDone'?'<small>Marcações por turma</small>':k==='exams'?'<small id="summary-exam-status" role="status">Consultando...</small>':'')+'</div>').join('')+'</div></details>'}
function refreshPedagogicalSummary(){if(!user||!$('pedagogicalSummary'))return;const v=EduQRSummary.calculate(db,EduQRClasses.list(db,user.id));for(const k of ['classes','students','activities','lessonDone'])$('summary-'+k).textContent=String(v[k]);$('summary-percent').textContent=v.percent===null?'—':v.percent+'%';$('summary-detail').textContent=v.expected?v.done+' de '+v.expected+' entregas esperadas':'Sem entregas esperadas'}
async function loadSummaryExams(){const root=$('pedagogicalSummary');if(!root||!user)return;const owner=user.id,request=++summaryExamRequest;const active=()=>user?.id===owner&&$('pedagogicalSummary')===root&&request===summaryExamRequest;try{if(!client||!navigator.onLine)throw Error('Offline');const n=await EduQRSummary.correctedExams(client,owner);if(active()){$('summary-exams').textContent=String(n);$('summary-exam-status').textContent='Com ao menos uma correção salva'}}catch{if(active()){$('summary-exams').textContent='—';$('summary-exam-status').textContent='Consulta indisponível'}}}
function mountPedagogicalSummary(){
 if(!user||page!=='Painel')return;
 if(!$('pedagogicalSummary')){
  $('view').insertAdjacentHTML('beforeend',summaryMarkup());
  const root=$('pedagogicalSummary');
  let requested=false;
  root.addEventListener('toggle',()=>{
   if($('pedagogicalSummary')!==root)return;
   uiPrefs.summaryOpen=root.open;
   uiSave();
   if(root.open&&!requested){
    requested=true;
    loadSummaryExams();
   }
  });
  root.open=uiPrefs.summaryOpen===true;
 }
 refreshPedagogicalSummary();
}
