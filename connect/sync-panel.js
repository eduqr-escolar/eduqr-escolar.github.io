/* Interface de homologação: nenhuma sincronização automática. */
function mountConnectSync(host,owner){
 const S=ConnectSync,el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const models={timetable:{api:ConnectTimetable,validate:ConnectTimetable.validate,label:'Horário e dias sem aula'},attendance:{api:ConnectAttendance,validate:ConnectAttendance.validateState,label:'Frequências'},history:{api:ConnectHistory,validate:ConnectHistory.validate,label:'Histórico de arquivos preparados'}};
 host.replaceChildren();host.append(el('p','Homologação. Use apenas dados fictícios. A sincronização é manual, por módulo e conta. Não envia nada para o SIAGE. Conflitos não são sobrescritos.'));
 const mod=el('select');mod.setAttribute('aria-label','Módulo para sincronizar');for(const [k,v] of Object.entries(models))mod.append(new Option(v.label,k));host.append(mod);
 const actions=el('div');actions.className='connect-actions';const inspect=el('button','Conferir versão na nuvem'),push=el('button','Enviar versão local'),pull=el('button','Receber versão da nuvem');for(const b of [inspect,push,pull])b.type='button';push.disabled=pull.disabled=true;actions.append(inspect,push,pull);host.append(actions);
 const status=el('p');status.setAttribute('role','status');host.append(status);let preview=null,busy=false,reloadRequired=false;
 const isCurrent=()=>user?.id===owner&&host.isConnected;
 const context=()=>{const m=models[mod.value];return {storage:localStorage,owner,module:mod.value,local:m.api,remote:S.makeAdapter(client,owner,mod.value,m.validate),isCurrent}};
 function controls(){inspect.disabled=busy||reloadRequired;mod.disabled=busy||reloadRequired;push.disabled=busy||reloadRequired||preview?.action!=='upload';pull.disabled=busy||reloadRequired||preview?.action!=='download'}
 const describe={empty:'Sem dados locais ou na nuvem.',synced:'As duas versões são iguais.',upload:'Versão local com alterações. Confirme para salvar uma cópia na nuvem.',download:'Há uma versão mais recente na nuvem. Receba-a após confirmação.',conflict:'Conflito: as versões são diferentes e não há base segura para substituição. Nenhuma versão será sobrescrita.'};
 async function run(action){
  if(busy||reloadRequired||!isCurrent())return;busy=true;controls();try{
   const opts=context();
   if(action==='inspect'){preview=await S.inspect(opts);if(!isCurrent())return;if(preview.action==='synced')await S.sync({...opts,preview,direction:'ack'});status.textContent=describe[preview.action];return}
   if(!preview||preview.action!==action)return;
   if(!confirm(action==='upload'?'Salvar esta versão de teste do módulo na nuvem da sua conta? Nenhum dado será enviado ao SIAGE.':'Salve qualquer edição aberta antes de receber a versão da nuvem. Edições ainda não salvas podem ser perdidas. Deseja continuar?'))return;
   const perform=()=>S.sync({...opts,preview,direction:action});
   const result=navigator.locks?.request?await navigator.locks.request('eduqr-connect-device-sync:'+owner,perform):await perform();
   preview=null;
   if(!isCurrent())return;
   status.textContent=result==='uploaded'?'Cópia na nuvem confirmada.':'Versão da nuvem recebida. Recarregue o módulo SIAGE para atualizar os controles.';
   if(result==='downloaded'){reloadRequired=true;for(const button of document.querySelectorAll('#view button,#view input,#view select,#view textarea'))if(!host.contains(button))button.disabled=true;const refresh=el('button','Reabrir módulo SIAGE');refresh.type='button';refresh.onclick=()=>go('SIAGE');host.append(refresh)}
  }catch(e){preview=null;status.textContent=e.message||'Operação indisponível. Registros preservados.'}finally{busy=false;controls()}
 }
 mod.onchange=()=>{preview=null;status.textContent='';controls()};
 inspect.onclick=()=>run('inspect');push.onclick=()=>run('upload');pull.onclick=()=>run('download');
}
