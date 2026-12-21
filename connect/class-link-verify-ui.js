'use strict';
(()=>{
 const $=id=>document.getElementById(id),file=$('classLinkFile'),consent=$('classLinkConsent'),button=$('verifyClassLink'),status=$('classLinkStatus'),desc=$('classLinkDesc');
 let link=null,generation=0,busy=false;
 const states={
 'wrong-origin':'A aba deixou o portal oficial. Nenhuma conferência válida.',
 'invalid-link':'Arquivo de vínculo inválido.',
 unsupported:'Abra a turma ou a listagem de aulas, frequência ou avaliações. Não use a tela de um registro individual.',
 'year-unverified':'Não foi possível confirmar o ano letivo no cabeçalho do SIAGE.',
 'year-mismatch':'Ano letivo diferente do vínculo. Associação bloqueada.',
 'layout-unverified':'Estrutura da turma não reconhecida. Associação bloqueada.',
 'class-mismatch':'Identificador da turma diferente do vínculo. Associação bloqueada.',
 'route-match':'Identificador e ano correspondem ao vínculo. Confira escola, turma, disciplina, etapa, turno e semestre manualmente. Nenhum lançamento autorizado.'
 };
 function controls(){button.disabled=busy||!consent.checked||!link;file.disabled=busy||!consent.checked}
 function reset(){generation++;link=null;file.value='';desc.textContent='';status.textContent='Nenhum vínculo carregado.';controls()}
 consent.onchange=reset;$('clearClassLink').onclick=()=>{consent.checked=false;reset()};
 file.onchange=async()=>{
  const f=file.files[0],ticket=++generation;link=null;desc.textContent='';status.textContent='';controls();
  if(!f||!consent.checked)return;
  try{if(f.size>16384)throw Error('Arquivo de vínculo acima de 16 KB.');const text=await f.text();if(ticket!==generation||!consent.checked)return;
   link=ConnectClassLinks.importLink(text);const e=link;
   desc.textContent='EduQR: '+e.local.className+' · '+e.local.subject+' | SIAGE: '+e.remote.school+' · '+e.remote.stage+' · '+e.remote.className+' · '+e.remote.shift+' · '+e.remote.subject+' · '+e.remote.structure+' · '+(e.remote.semester==='anual'?'Anual':e.remote.semester+'º semestre')+' · '+e.year;
   status.textContent='Vínculo manual carregado. Abra a turma correspondente e confira.';
  }catch(e){if(ticket===generation)status.textContent=e.message}finally{controls()}
 };
 button.onclick=async()=>{
  if(busy||!link||!consent.checked)return;const ticket=++generation,expected=link;busy=true;controls();status.textContent='Verificando ano e identificador na aba ativa…';
  try{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
   if(!tab||!Number.isInteger(tab.id)||!ConnectSiageInspect.mayInspect(tab.url)){if(ticket===generation)status.textContent='Abra a turma no Diário do portal oficial.';return}
   const r=await chrome.scripting.executeScript({target:{tabId:tab.id},func:ConnectClassLinkVerify.comparePage,args:[expected.remote.classId,expected.year]});
   if(ticket!==generation||!consent.checked)return;
   const result=r.length===1?r[0].result:null;status.textContent=result?.version===1&&Object.hasOwn(states,result.state)?states[result.state]:'Não foi possível confirmar a turma.';
  }catch{if(ticket===generation)status.textContent='Conferência indisponível. Abra a extensão na aba do SIAGE e tente novamente.'}
  finally{busy=false;controls()}
 };
 controls();
})();
