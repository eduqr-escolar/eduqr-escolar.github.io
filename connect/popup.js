'use strict';
const $=id=>document.getElementById(id),W=ConnectWorkflows;
let generation=0,packageData=null;
function cellRow(frag,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td)}frag.append(tr)}
function clearPackage(){
 generation++;packageData=null;
 for(const id of ['review','lessonReview','attendanceReview'])$(id).hidden=true;
 for(const id of ['rows','lessonRows','lessonDetails','matchRows','attendanceRows'])$(id).replaceChildren();
 for(const id of ['scope','warning','total','missing','omitted','lessonScope','matchStatus','attendanceScope','attendancePresent','attendanceAbsent','attendanceMissing'])$(id).textContent='';
 $('matchRoster').value='';$('status').textContent='Nenhum arquivo carregado.';
}
function clear(){clearPackage();$('file').value='';$('roster').value='';$('rosterOutput').value='';$('rosterOutput').hidden=true;$('rosterStatus').textContent=''}
function render(p){
 packageData=p;const s=p.scope,base=[s.className,s.subject,s.year,s.period+'º bimestre'].join(' · '),frag=document.createDocumentFragment();
 if(p.kind==='attendance'){
  const a=ConnectAttendance.summary(p.rows);$('attendanceScope').textContent=base+' · '+s.date+' · '+s.slot+'ª aula';$('attendancePresent').textContent=a.present;$('attendanceAbsent').textContent=a.absent;$('attendanceMissing').textContent=a.missing;for(const r of p.rows)cellRow(frag,[r.name,r.registration||'Pendente',ConnectAttendance.label[r.status]]);$('attendanceRows').replaceChildren(frag);$('attendanceReview').hidden=false;
 }else if(p.kind==='lessons'){
  $('lessonScope').textContent=base+' · '+p.rows.length+' aula(s) · '+(p.source==='confirmed-timetable'?'Confirmação manual do horário':'Registro de aulas');for(const r of p.rows)cellRow(frag,[r.date,String(r.slot),r.title+' · '+r.category]);$('lessonRows').replaceChildren(frag);
  const host=$('lessonDetails'),counts=W.pedagogySummary(p);
  host.append(document.createTextNode(counts.detailed+' aula(s) com detalhes pedagógicos · '+counts.basic+' registro(s) simples. Nenhum campo está validado no SIAGE.'));
  for(const r of p.rows.filter(x=>x.pedagogy)){
   const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=r.date+' · '+r.slot+'ª aula · '+r.title;details.append(summary);
   for(const [label,value] of W.pedagogyText(r.pedagogy)){const line=document.createElement('p'),name=document.createElement('strong');name.textContent=label+': ';line.append(name,document.createTextNode(value));details.append(line)}host.append(details);
  }
  $('lessonReview').hidden=false;
 }else{
  const stats=EduQRConnect.stats(p);$('scope').textContent=base+' · '+EduQRConnect.label[s.field];$('total').textContent=stats.total;$('missing').textContent=stats.missing;$('omitted').textContent=stats.omitted;$('warning').textContent=stats.missing?'Estudantes sem matrícula não podem ser associados.':'';
  for(const r of p.rows)cellRow(frag,[r.name,r.registration||'Pendente',r.grade.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})]);$('rows').replaceChildren(frag);$('review').hidden=false;
 }
 $('status').textContent='Arquivo validado localmente.';
}
$('file').addEventListener('change',async()=>{const file=$('file').files[0];clearPackage();const ticket=generation;if(!file)return;try{if(file.size>1024*1024)throw Error('Arquivo acima de 1 MB.');const raw=JSON.parse(await file.text()),p=raw?.kind==='lessons'?W.validateLessons(raw):raw?.kind==='attendance'?ConnectAttendance.validatePackage(raw):EduQRConnect.validate(raw);if(ticket!==generation)return;render(p)}catch(e){if(ticket===generation)$('status').textContent='Arquivo recusado: '+(e instanceof SyntaxError?'JSON inválido.':e.message)}});
$('matchRoster').oninput=()=>{$('matchStatus').textContent='';$('matchRows').replaceChildren()};
$('match').onclick=()=>{if(packageData?.kind!=='grades')return;$('matchRows').replaceChildren();try{const result=W.matchGrades(packageData,$('matchRoster').value),frag=document.createDocumentFragment();for(const r of result.rows)cellRow(frag,[r.name,r.registration||'—',r.status+(r.status==='Nome divergente'?' · destino: '+r.targetName:'')]);$('matchRows').append(frag);$('matchStatus').textContent=result.matched+' correspondência(s), '+result.blocked+' pendência(s), '+result.notInPackage+' estudante(s) do destino sem nota no pacote. Confira também turma e disciplina. Nenhum dado enviado.'}catch(e){$('matchStatus').textContent=e.message}};
$('roster').oninput=()=>{$('rosterOutput').value='';$('rosterOutput').hidden=true;$('rosterStatus').textContent=''};
$('validateRoster').onclick=()=>{try{const rows=W.parseRoster($('roster').value);$('rosterOutput').value=W.rosterText(rows);$('rosterOutput').hidden=false;$('rosterOutput').focus();$('rosterOutput').select();$('rosterStatus').textContent=rows.length+' estudante(s) validados. Copie a lista selecionada e revise turma e duplicidades na tela Estudantes.'}catch(e){$('rosterOutput').value='';$('rosterOutput').hidden=true;$('rosterStatus').textContent=e.message}};
$('clear').onclick=clear;
