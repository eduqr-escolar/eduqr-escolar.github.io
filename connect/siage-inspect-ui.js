/* Ação explícita na aba ativa. Não injeta em outras origens nem mantém acesso. */
'use strict';
(()=>{
 const $=id=>document.getElementById(id),api=ConnectSiageInspect,button=$('inspectSiage'),status=$('siageStatus'),details=$('siageDetails');
 let busy=false;
 function line(label,value){const p=document.createElement('p'),strong=document.createElement('strong');strong.textContent=label+': ';p.append(strong,document.createTextNode(value));details.append(p)}
 function render(info){
  details.replaceChildren();
  if(!info||info.version!==1){status.textContent='Resposta não reconhecida. Nenhum preenchimento realizado.';return}
  if(info.state==='login'){status.textContent='Entre no SIAGE normalmente e abra o Diário.';return}
  if(info.state==='wrong-origin'||info.state==='unsupported'){status.textContent='Abra uma tela compatível do Diário do SIAGE. Nenhum dado foi consultado.';return}
  if(!['recognized','incomplete'].includes(info.state)||!Object.hasOwn(api.routeLabels,info.route)){status.textContent='Tela não reconhecida.';return}
  status.textContent=info.state==='recognized'?'Estrutura reconhecida. Apenas consulta.':'Estrutura incompleta ou diferente da análise de 2026. Aguarde a página carregar e confira novamente.';
  line('Tela',api.routeLabels[info.route]);
  if(info.labels.length)line('Campos identificados',info.labels.join(' · '));
  if(info.tabs.length)line('Abas do diário',info.tabs.join(' · '));
  for(const t of info.tables){
   line('Colunas',t.headers.join(' · '));
   if(t.kind==='grades'){line('Períodos com notas lançadas',String(t.states['NOTAS LANÇADAS']));line('Pendentes',String(t.states['PENDENTE LANÇAMENTO']));line('Solicitação de liberação disponível',String(t.actions['SOLICITAR LIBERAÇÃO DE EDIÇÃO']))}
   if(['gradeMatrix','attendanceMatrix','roster'].includes(t.kind))line('Identificação','Matrícula não consta como coluna reconhecida. Associação automática bloqueada.');
   if(Object.hasOwn(t,'controlCount'))line('Campos de lançamento',t.controlCount+' detectados; '+t.disabledCount+' indisponíveis para edição nesta tela.');
  }
  line('Ação permitida','Consultar estrutura. Nenhum lançamento, edição ou salvamento.');
 }
 button.onclick=async()=>{
  if(busy)return;busy=true;button.disabled=true;details.replaceChildren();status.textContent='Verificando a aba ativa…';
  try{
   const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
   if(!tab||!Number.isInteger(tab.id)||!api.isPortal(tab.url)){status.textContent='Abra o portal oficial professor.see.pb.gov.br na aba ativa.';return}
   if(!api.mayInspect(tab.url)){status.textContent='Entre no SIAGE normalmente e abra uma tela do Diário. Nenhuma consulta realizada.';return}
   const results=await chrome.scripting.executeScript({target:{tabId:tab.id},func:api.inspectPage});
   if(results.length!==1){status.textContent='Não foi possível conferir a tela.';return}
   render(results[0].result);
  }catch{status.textContent='Consulta indisponível. Reabra a extensão na aba do SIAGE e tente novamente.'}
  finally{button.disabled=false;busy=false}
 };
})();
