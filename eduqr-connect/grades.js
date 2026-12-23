'use strict';
const G=EduQRGradeInput,$=id=>document.getElementById(id),sourceTab=Number(new URL(location.href).searchParams.get('siageTab'));
let checked=null,busy=false;
const notice=text=>$('gradeNotice').textContent=text;
function invalidate(){checked=null;$('gradeFill').disabled=true;}
function lock(value){busy=value;for(const id of ['gradePaste','gradeOverwrite','gradeCheck','gradeClear'])$(id).disabled=value;$('gradeFill').disabled=value||!checked?.plan.actions.length;}
function show(rows,results=[]){
 $('gradeRows').replaceChildren();rows.forEach((row,index)=>{const tr=document.createElement('tr');
  for(const text of [row.name,row.values.map((v,i)=>v===null?'':G.fields[i]+': '+v.toFixed(1).replace('.',',')).filter(Boolean).join(' · '),results[index]?.status||row.errors.join(' ')]){const td=document.createElement('td');td.textContent=text;tr.append(td)}$('gradeRows').append(tr);
 });
}
async function portal(request){
 if(!Number.isInteger(sourceTab)||sourceTab<=0)throw Error('Abra a tela de notas do SIAGE e depois abra Notas pelo ícone da extensão.');
 const tab=await chrome.tabs.get(sourceTab);if(!tab?.url||new URL(tab.url).origin!=='https://professor.see.pb.gov.br')throw Error('A aba do SIAGE foi fechada ou alterada.');
 const result=await chrome.scripting.executeScript({target:{tabId:sourceTab},func:eduqrGradePage,args:[request]});
 const value=result?.[0]?.result;if(!value)throw Error('Não foi possível ler a tela de notas.');return value;
}
$('gradePaste').oninput=()=>{invalidate();$('gradeRows').replaceChildren();$('gradeCount').textContent='';notice('Dados alterados. Clique em Conferir estudantes.');};
$('gradeOverwrite').onchange=()=>{invalidate();notice('Opção de substituição alterada. Confira os estudantes novamente.');};
$('gradeClear').onclick=()=>{invalidate();$('gradePaste').value='';$('gradeOverwrite').checked=false;$('gradeRows').replaceChildren();$('gradeCount').textContent='';notice('Campos da extensão limpos. As notas no SIAGE permanecem como estão.');};
$('gradeCheck').onclick=async()=>{
 invalidate();lock(true);
 try{const rows=G.parse($('gradePaste').value);show(rows);const page=await portal({mode:'read'});if(!page.ok)throw Error(page.reason);
  const plan=G.plan(rows,page.students,$('gradeOverwrite').checked);show(rows,plan.results);checked={signature:page.signature,rows,plan};
  const recognized=plan.results.filter(r=>/campo\(s\) a preencher|Notas já iguais|Nenhum campo a preencher/.test(r.status)).length;
  $('gradeCount').textContent=recognized+' reconhecido(s) · '+(rows.length-recognized)+' para conferir · '+plan.actions.length+' campo(s) a preencher';
  notice(plan.actions.length?'Confira a tabela. Clique em Preencher notas para colar no SIAGE.':'Nenhum campo a preencher. Confira as situações na tabela.');
 }catch(e){invalidate();notice(e.message);}finally{lock(false);}
};
$('gradeFill').onclick=async()=>{
 if(busy||!checked?.plan.actions.length)return;const preview=checked;lock(true);invalidate();
 try{const result=await portal({mode:'fill',signature:preview.signature,actions:preview.plan.actions});notice(result.reason);$('gradeCount').textContent=(result.filled||0)+' campo(s) preenchido(s) no formulário · salvamento manual';if(!result.ok)notice(result.reason+' Clique em Conferir estudantes antes de outra tentativa.');}
 catch(e){notice('Preenchimento sem confirmação. Confira o SIAGE antes de repetir. '+e.message);}finally{lock(false);}
};
document.querySelector('.module-nav').addEventListener('click',event=>{if(busy&&event.target.closest('a')){event.preventDefault();notice('Aguarde a conferência ou o preenchimento terminar antes de trocar de área.');}},true);
