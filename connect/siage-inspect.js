/* Executado somente sob solicitação do professor, na aba ativa. Sem rede, escrita,
   valores de campos, identificadores, nomes, URL completa ou armazenamento. */
(function(root){
 'use strict';
 function isPortal(url){
  try{const u=new URL(url);return u.origin==='https://professor.see.pb.gov.br'&&u.username===''&&u.password===''}catch{return false}
 }
 function mayInspect(url){if(!isPortal(url))return false;const p=new URL(url).pathname;return p==='/diario'||p==='/diario/'||p==='/diario/minhas-turmas/listagem-turmas'||p.startsWith('/diario/minhas-turmas/listagem-turmas/')}
 // Função autônoma: chrome.scripting.executeScript serializa somente esta função.
 function inspectPage(){
  const safe=(state)=>({version:1,state});
  if(location.origin!=='https://professor.see.pb.gov.br')return safe('wrong-origin');
  const path=location.pathname.replace(/\/$/,'');
  if(path==='/auth'||path.startsWith('/auth/'))return safe('login');
  const root='/diario/minhas-turmas/listagem-turmas';
  const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  const matched=path.match(new RegExp('^'+root+'/turma/'+uuid+'(?:/(.*))?$','i'));
  let route='unknown';
  if(path==='/diario')route='diary';
  else if(path===root)route='classes';
  else if(matched){
   const suffix=matched[1]||'';
   if(!suffix||suffix==='visualizar-turma')route='class';
   else if(suffix==='registro-aula')route='lesson-list';
   else if(new RegExp('^registro-aula/visualizar/'+uuid+'$','i').test(suffix))route='lesson-view';
   else if(suffix==='frequencia')route='attendance-list';
   else if(suffix==='frequencia/cadastrar')route='attendance-new';
   else if(new RegExp('^frequencia/visualizar/'+uuid+'$','i').test(suffix))route='attendance-view';
   else if(suffix==='novo-registro-avaliacoes')route='grade-list';
   else if(new RegExp('^novo-registro-avaliacoes/visualizar/'+uuid+'$','i').test(suffix))route='grade-view';
  }
  if(route==='unknown')return safe('unsupported');
  const normalize=t=>String(t||'').normalize('NFC').replace(/\s+/g,' ').trim().toLocaleUpperCase('pt-BR');
  const visible=e=>!e.hidden&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
  const all=(scope,selector)=>Array.from(scope.querySelectorAll(selector)).filter(visible);
  const text=e=>normalize(e.innerText??e.textContent);
  // Nenhum texto arbitrário da página sai da função: apenas vocabulário aprovado.
  const allow=(values,list)=>[...new Set(values.filter(v=>list.includes(v)))];
  const heads=allow(all(document,'h1,h2,h3,h4,h5').map(text),['DIÁRIO','LISTAGEM DE TURMAS','VISUALIZAR TURMA','REGISTRO DE AULA','FREQUÊNCIA','REGISTRO DE AVALIAÇÕES','AVALIAÇÕES','REGISTRO DE AVALIAÇÃO E NOTAS','SELECIONE UM MÊS E UMA DATA PARA O REGISTRO DE AULA']);
  const tabs=allow(all(document,'[role=tab]').map(text),['VISUALIZAR TURMA','REGISTRO DE AULA','REGISTRO DE AVALIAÇÕES','FREQUÊNCIA','BOLETIM ESCOLAR','ESTUDANTES','REMANEJADOS/MOVIMENTADOS']);
  const labels=allow(all(document,'label').map(text),['DATA','PERÍODO','MODO DE AULA','AULA','AVALIAÇÃO','TIPO DE AULA','PLANO DE ENSINO','AVULSO','UNIDADE TEMÁTICA','OBJETOS DE CONHECIMENTO','COMPETÊNCIAS/CAMPO DE EXPERIÊNCIAS','HABILIDADE','METODOLOGIA','OBSERVAÇÕES','TEMPO','ESTUDANTE','ESCOLA','COMPONENTE CURRICULAR','ETAPA','TURNO','TURMA','MÊS']);
  const buttons=allow(all(document,'button').flatMap(e=>[text(e),normalize(e.title)]),['REGISTRAR AULA','CALENDÁRIO ESCOLAR ANUAL','REGISTRAR FREQUÊNCIA','BUSCAR','LIMPAR','VISUALIZAR','EDITAR','REMOVER','REGISTRAR','SOLICITAR LIBERAÇÃO DE EDIÇÃO','SALVAR','CANCELAR','FECHAR']);
  const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  const shapes={
   classes:['ESCOLA','ETAPA','TURMA','TURNO','COMPONENTE CURRICULAR','TIPO OU ESTRUTURA','É SEMESTRAL?','SEMESTRE','CARGA HORÁRIA','AÇÃO'],
   roster:['NOME','AÇÕES'],
   lessons:['DATA','PERÍODO','MODO DE AULA','TIPO DE AULA','AÇÕES'],
   attendance:['DATA','PERÍODO','TEMPO','PRESENÇA','RESPONSÁVEL','AÇÕES'],
   grades:['TIPO DE AVALIAÇÕES','PERÍODO','SITUAÇÃO DO REGISTRO','SITUAÇÃO DA EDIÇÃO','AÇÕES'],
   gradeMatrix:['ESTUDANTES','1ª UNIDADE','2ª UNIDADE','3ª UNIDADE','REC GLOBAL','MÉDIA DO PERÍODO']
  };
  const tables=[];
  for(const table of all(document,'table')){
   const headers=all(table,'th').map(text);
   let kind=Object.keys(shapes).find(k=>eq(headers,shapes[k]));
   if(!kind&&headers[0]==='NOME'&&headers.length>1&&headers.slice(1).every(h=>/^(?:[1-9]|1[0-9]|20)º TEMPO$/.test(h))&&new Set(headers).size===headers.length)kind='attendanceMatrix';
   if(!kind&&route==='attendance-new'&&eq(headers,['NOME']))kind='attendancePending';
   if(!kind)continue;
   const rows=all(table,'tbody tr').filter(r=>all(r,'td').length===headers.length);
   const info={kind,headers,rowCount:rows.length,registrationColumn:false};
   if(kind==='attendanceMatrix'||kind==='gradeMatrix'){
    const controls=all(table,'tbody input').filter(e=>kind==='attendanceMatrix'?e.type==='checkbox':e.type==='text'||e.type==='number');
    info.controlCount=controls.length;info.disabledCount=controls.filter(e=>e.disabled||e.readOnly).length;
   }
   if(kind==='grades'){
    const states={'NOTAS LANÇADAS':0,'PENDENTE LANÇAMENTO':0,other:0};
    const actions={'SOLICITAR LIBERAÇÃO DE EDIÇÃO':0,REGISTRAR:0,VISUALIZAR:0};
    for(const r of rows){
     const td=all(r,'td'),state=text(td[2]);
     if(Object.hasOwn(states,state))states[state]++;else states.other++;
     for(const b of all(td[4],'button')){const title=normalize(b.title);if(Object.hasOwn(actions,title))actions[title]++}
    }
    info.states=states;info.actions=actions;
   }
   tables.push(info);
  }
  const has=k=>tables.filter(t=>t.kind===k).length===1;
  const hasLabels=arr=>arr.every(x=>labels.includes(x));
  let recognized=false;
  switch(route){
   case 'diary':recognized=heads.includes('DIÁRIO');break;
   case 'classes':recognized=heads.includes('LISTAGEM DE TURMAS')&&has('classes');break;
   case 'class':recognized=tabs.includes('VISUALIZAR TURMA')&&has('roster');break;
   case 'lesson-list':recognized=has('lessons')&&heads.includes('REGISTRO DE AULA');break;
   case 'lesson-view':recognized=heads.includes('REGISTRO DE AULA')&&hasLabels(['DATA','PERÍODO','MODO DE AULA','TIPO DE AULA']);break;
   case 'attendance-list':recognized=has('attendance')&&heads.includes('FREQUÊNCIA');break;
   case 'attendance-new':recognized=heads.includes('FREQUÊNCIA')&&hasLabels(['DATA','PERÍODO','TEMPO','ESTUDANTE'])&&(has('attendancePending')||has('attendanceMatrix'));break;
   case 'attendance-view':recognized=heads.includes('FREQUÊNCIA')&&has('attendanceMatrix');break;
   case 'grade-list':recognized=has('grades')&&heads.includes('REGISTRO DE AVALIAÇÕES');break;
   case 'grade-view':recognized=has('gradeMatrix')&&heads.includes('REGISTRO DE AVALIAÇÃO E NOTAS');break;
  }
  return {version:1,state:recognized?'recognized':'incomplete',route,headings:heads,tabs,labels,buttons,tables,writeEnabled:false};
 }
 const routeLabels={diary:'Diário',classes:'Listagem de turmas',class:'Visualizar turma','lesson-list':'Registro de aula — listagem','lesson-view':'Registro de aula — consulta','attendance-list':'Frequência — listagem','attendance-new':'Frequência — formulário','attendance-view':'Frequência — consulta','grade-list':'Registro de avaliações — listagem','grade-view':'Registro de avaliações — consulta'};
 const api={isPortal,mayInspect,inspectPage,routeLabels};if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectSiageInspect=api;
})(globalThis);
