'use strict';
const $=id=>document.getElementById(id),S=ConnectAssist,F=ConnectLabFixtures;
let p,t,preview=null,receipt=null,readers=[];
const format=v=>v===null?'Vazio':typeof v==='object'?v.title+' · '+v.category:typeof v==='number'?v.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1}):v==='present'?'Presente':v==='absent'?'Falta':String(v);
const scope=s=>[s.className,s.subject,s.year,s.period+'º bimestre',s.field?EduQRConnect.label[s.field]:'',s.date?s.date+' · '+s.slot+'ª aula':''].filter(Boolean).join(' · ');
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const record=r=>p.kind==='lessons'?r.date:r.name;
const id=r=>p.kind==='lessons'?r.slot+'ª aula':r.registration;
function row(host,items){const tr=el('tr');for(const item of items){const td=el('td');if(item instanceof Node)td.append(item);else td.textContent=item;tr.append(td)}host.append(tr);return tr}
function refreshButtons(){$('apply').disabled=!preview||preview.blocked>0||!preview.ready||!$('confirm').checked;$('undo').disabled=!receipt}
function change(){preview=null;$('results').hidden=true;$('resultRows').replaceChildren();$('status').textContent='Destino editado. Confira novamente antes de preencher.';$('confirm').checked=false;refreshButtons(); }
function field(r){
 const box=el('div');
 if(p.kind==='grades'){const v=el('input');v.type='number';v.min='0';v.max='10';v.step='0.1';v.value=r.value===null?'':String(r.value);v.setAttribute('aria-label','Nota de '+record(r));v.oninput=change;box.append(v);readers.push(()=>v.value===''?(v.validity.badInput?NaN:null):Number(v.value))}
 else if(p.kind==='attendance'){const v=el('select');v.setAttribute('aria-label','Frequência de '+record(r));for(const [k,l] of [['','Não lançada'],['present','Presente'],['absent','Falta']])v.append(new Option(l,k));v.value=r.value??'';v.onchange=change;box.append(v);readers.push(()=>v.value||null)}
 else{const title=el('input'),category=el('input');title.placeholder='Conteúdo';category.placeholder='Tipo';title.setAttribute('aria-label','Conteúdo '+id(r));category.setAttribute('aria-label','Tipo '+id(r));title.value=r.value?.title??'';category.value=r.value?.category??'';title.oninput=category.oninput=change;box.append(title,category);readers.push(()=>!title.value&&!category.value?null:{title:title.value,category:category.value})}
 return box;
}
function renderTarget(){readers=[];$('targetRows').replaceChildren();$('targetScope').textContent=scope(t.scope);for(const r of t.rows)row($('targetRows'),[record(r),id(r),field(r)])}
function snapshot(){return {...t,rows:t.rows.map((r,i)=>({...r,value:readers[i]()}))}}
const proposed=r=>p.kind==='grades'?r.grade:p.kind==='attendance'?r.status:{title:r.title,category:r.category};
const labels={ready:'Campo vazio',same:'Já corresponde',missing:'Sem matrícula',notFound:'Não encontrado',nameMismatch:'Nome divergente',conflict:'Valor diferente existente'};
function reset(){
 const data=F.get($('kind').value);p=data.package;t=data.target;preview=receipt=null;
 const scenario=$('scenario').value,first=t.rows.find(r=>p.kind==='lessons'?r.date===p.rows[0].date&&r.slot===p.rows[0].slot:r.registration===p.rows[0].registration);
 if(scenario==='existing')first.value=p.kind==='grades'?6.0:p.kind==='attendance'?'absent':{title:'Conteúdo já registrado',category:'Aula'};
 if(scenario==='same')first.value=proposed(p.rows[0]);
 if(scenario==='missing')t.rows=t.rows.filter(r=>r!==first);
 if(scenario==='scope')t.scope.period='2';
 if(scenario==='duplicate')t.rows.push({...first});
 $('sourceScope').textContent=scope(p.scope);$('sourceRows').replaceChildren();
 for(const r of p.rows)row($('sourceRows'),[record(r),id(r),format(proposed(r))]);
 $('sourceOmitted').textContent=p.kind==='grades'?p.omitted+' estudante fictício sem nota no pacote; não será preenchido.':'Somente registros presentes no pacote serão considerados.';
 renderTarget();$('resultRows').replaceChildren();$('results').hidden=true;$('confirm').checked=false;$('status').textContent='Confira os dados para começar.';refreshButtons();
}
function inspect(){
 preview=null;$('confirm').checked=false;$('resultRows').replaceChildren();$('results').hidden=true;
 try{preview=S.plan(p,snapshot());for(const r of preview.rows){const tr=row($('resultRows'),[r.label,format(r.current),format(r.next),labels[r.status]]);tr.lastChild.className=['ready','same'].includes(r.status)?r.status:'blocked'}$('results').hidden=false;$('status').textContent=preview.ready+' campo(s) vazio(s), '+preview.same+' já correspondentes, '+preview.blocked+' pendência(s), '+preview.extra+' registro(s) adicionais que não serão alterados. '+(preview.blocked?'Preenchimento bloqueado.':'Confira antes de autorizar.')}
 catch(e){$('status').textContent=e.message}refreshButtons();
}
$('inspect').onclick=inspect;$('confirm').onchange=refreshButtons;
$('apply').onclick=()=>{try{const applied=S.apply(p,snapshot(),preview,$('confirm').checked);t=applied.after;receipt=applied.undo;preview=null;renderTarget();$('results').hidden=true;$('resultRows').replaceChildren();$('status').textContent='Campos preenchidos apenas na simulação. Nenhum lançamento oficial realizado.'}catch(e){$('status').textContent=e.message;preview=null}$('confirm').checked=false;refreshButtons()};
$('undo').onclick=()=>{if(!confirm('Desfazer exclusivamente o último preenchimento simulado?'))return;try{t=S.undo(snapshot(),receipt,true);receipt=preview=null;renderTarget();$('resultRows').replaceChildren();$('results').hidden=true;$('status').textContent='Preenchimento simulado desfeito.'}catch(e){$('status').textContent=e.message}$('confirm').checked=false;refreshButtons()};
$('reset').onclick=reset;$('kind').onchange=reset;$('scenario').onchange=reset;reset();
