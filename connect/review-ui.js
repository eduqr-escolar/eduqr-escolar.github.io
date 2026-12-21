'use strict';
const $=id=>document.getElementById(id),R=ConnectReview;
let p=null,result=null,generation=0;
const inputs=['className','subject','year','period','field','date','slot','target'];
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const showValue=v=>v===null?'Vazio':typeof v==='object'?v.title+' · '+v.category:typeof v==='number'?v.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1}):v==='present'?'Presente':v==='absent'?'Falta':String(v);
const labels={ready:'Campo vazio',same:'Já corresponde',missing:'Sem matrícula',notFound:'Não encontrado',nameMismatch:'Nome divergente',conflict:'Valor divergente'};
const showScope=s=>[s.className,s.subject,s.year,s.period+'º bimestre',s.field?EduQRConnect.label[s.field]:'',s.date?s.date+' · '+s.slot+'ª aula':''].filter(Boolean).join(' · ');
const blocked=r=>!['ready','same'].includes(r.status);
function row(host,items,style){const tr=el('tr');for(const v of items)tr.append(el('td',v));if(style)tr.lastChild.className=style;host.append(tr)}
function invalidate(message=''){result=null;$('report').hidden=true;$('results').replaceChildren();$('extras').replaceChildren();$('counts').replaceChildren();$('conclusion').textContent='';$('status').textContent=message}
function clearData(){generation++;p=null;for(const id of inputs)$(id).value='';$('file').value='';$('fileStatus').textContent='Nenhum arquivo selecionado.';$('sourceScope').hidden=true;$('sourceScope').textContent='';$('destination').hidden=true;invalidate()}
for(const [k,v] of Object.entries(EduQRConnect.label))$('field').append(new Option(v,k));
for(let i=1;i<=20;i++)$('slot').append(new Option(i+'ª aula',String(i)));
$('permission').onchange=()=>{clearData();$('file').disabled=!$('permission').checked};
$('file').onchange=async()=>{
 const f=$('file').files[0];generation++;p=null;const ticket=generation;for(const id of inputs)$(id).value='';$('destination').hidden=true;$('sourceScope').hidden=true;$('sourceScope').textContent='';invalidate();$('fileStatus').textContent='Nenhum arquivo selecionado.';
 if(!f||!$('permission').checked)return;
 try{
  if(f.size>1048576)throw Error('Arquivo acima de 1 MB.');
  const text=await f.text();if(ticket!==generation||!$('permission').checked)return;
  p=R.parsePackage(text);$('fileStatus').textContent='Arquivo validado: '+p.rows.length+' registro(s).';$('sourceScope').textContent=showScope(p.scope);$('sourceScope').hidden=false;
  $('fieldLabel').hidden=p.kind!=='grades';$('dateLabel').hidden=$('slotLabel').hidden=p.kind!=='attendance';
  $('format').textContent=p.kind==='lessons'?'Cabeçalho: Data;Aula;Conteúdo;Tipo. Use datas AAAA-MM-DD e os números das aulas. Se não houver lançamento, conteúdo e tipo ficam vazios.':p.kind==='grades'?'Cabeçalho: Nome;Matrícula;Nota. Use nota de 0 a 10 com até uma casa decimal; zero é uma nota, não um campo vazio.':'Cabeçalho: Nome;Matrícula;Frequência. Use Presente, Falta ou campo vazio.';
  $('target').placeholder=p.kind==='lessons'?'Data;Aula;Conteúdo;Tipo\n2027-03-10;1;;':p.kind==='grades'?'Nome;Matrícula;Nota\nAluno fictício A;000001;':'Nome;Matrícula;Frequência\nAluno fictício A;000001;';
  $('destination').hidden=false;
 }catch(e){if(ticket===generation)$('fileStatus').textContent=e.message}
};
for(const id of inputs)$(id).addEventListener('input',()=>invalidate('Dados alterados. Faça uma nova conferência.'));
function renderRows(){
 if(!result)return;$('results').replaceChildren();
 const filter=$('filter').value,rows=result.rows.filter(r=>filter==='all'||(filter==='blocked'?blocked(r):r.status===filter));
 for(const r of rows)row($('results'),[r.label,r.key||'—',r.targetLabel||'—',r.targetLabel?showValue(r.current):'—',showValue(r.next),labels[r.status]],blocked(r)?'blocked':r.status);
 if(!rows.length){const tr=el('tr'),td=el('td','Nenhum registro nesta seleção.');td.colSpan=6;td.className='empty-row';tr.append(td);$('results').append(tr)}
}
$('filter').onchange=renderRows;
$('inspect').onclick=()=>{
 if(!p||!$('permission').checked)return;invalidate();
 try{
  const context={className:$('className').value.trim(),subject:$('subject').value.trim(),year:/^\d{4}$/.test($('year').value)?Number($('year').value):NaN,period:$('period').value,field:$('field').value,date:$('date').value,slot:Number($('slot').value)};
  result=R.compare(p,context,$('target').value);
  for(const [v,l] of [[result.ready,'Campos vazios'],[result.same,'Já iguais'],[result.blocked,'Pendências'],[result.extra,'Adicionais'],...(p.kind==='grades'?[[result.omitted,'Sem nota no pacote']]:[])]){const d=el('div');d.className='count';d.append(el('strong',String(v)),el('span',l));$('counts').append(d)}
  $('conclusion').textContent=(result.blocked?'Há pendências. Não prossiga até resolvê-las.':'Conferência sem divergências na lista fornecida. Isso não confirma o SIAGE nem autoriza lançamento.')+(p.kind==='lessons'&&p.rows.some(r=>r.pedagogy)?' Os detalhes pedagógicos adicionais não são comparados nesta tela; revise-os na extensão.':'');
  $('filter').value='all';renderRows();$('extras').replaceChildren();for(const r of result.extras)row($('extras'),result.kind==='lessons'?[r.date+' · '+r.slot+'ª aula','Aula',showValue(r.value)]:[r.registration,r.name,showValue(r.value)]);
  $('extraDetails').hidden=!result.extras.length;$('report').hidden=false;$('status').textContent='Conferência local concluída; nenhum valor foi escrito.';
 }catch(e){$('status').textContent=e.message}
};
$('clear').onclick=()=>{clearData();$('permission').checked=false;$('file').disabled=true};
