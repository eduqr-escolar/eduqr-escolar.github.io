/* Main teacher card: a local write and a server acknowledgement are separate events. */
(()=>{
 let owner=null,local=false,localError=false,syncing=false,last=null,slowTimer=null,receiptToken=0,receiptOpen=false,retry=null,displayedState=null;
 const el=id=>document.getElementById(id),current=id=>!!id&&id===owner;
 const cancelSlow=()=>{clearTimeout(slowTimer);slowTimer=null;};
 function paint(state,text,detail='',allowRetry=false){
  const box=el('teacherSaveFeedback');if(!box)return;box.hidden=!owner;box.dataset.state=state;displayedState=state;el('teacherSaveText').textContent=text;const command=el('saveCommandReceipt');if(command)command.textContent=text;
  el('teacherSaveDetail').textContent=detail||(last?'Última sincronização: '+new Date(last).toLocaleString('pt-BR'):'');
  const button=el('teacherSaveRetry');button.hidden=!allowRetry;button.disabled=syncing;button.onclick=()=>{if(!syncing&&retry)retry();};
 }
 function waiting(id,pending){if(!current(id)||localError)return;paint('pending',pending&&local?'Salvo neste aparelho · aguardando sincronização':'Aguardando confirmação da sincronização','',true);}
 const api={
  setAccount(id){if(id===owner)return;cancelSlow();owner=id||null;local=false;localError=false;syncing=false;receiptOpen=false;last=null;if(owner)try{{const value=localStorage.getItem('eduqr-last-sync:'+owner);last=value&&Number.isFinite(Date.parse(value))?value:null;}}catch{}paint('checking','Conferindo sincronização…');},
  seed(id,pending,verified){if(!current(id))return;local=!!verified;if(pending)waiting(id,true);},
  saving(id){if(!current(id))return;paint('saving','Salvando…');},
  localSaved(id){if(!current(id))return;local=true;localError=false;receiptOpen=true;const token=++receiptToken;queueMicrotask(()=>{if(token===receiptToken)receiptOpen=false;});waiting(id,true);},
  localFailed(id){if(!current(id))return;localError=true;receiptOpen=false;paint('error','Não foi possível salvar neste aparelho','Tente salvar o comando novamente.');},
  waiting,
  syncing(id,pending){if(!current(id))return;syncing=true;if(localError)return;paint('saving',pending&&local?'Salvo neste aparelho · sincronizando…':'Conferindo sincronização…');cancelSlow();slowTimer=setTimeout(()=>{if(!current(id)||!syncing||localError)return;paint('pending',pending&&local?'Conexão lenta · alteração salva neste aparelho':'Conexão lenta · aguardando confirmação','Aguarde. O envio continua em andamento.');},8000);},
  synced(id){if(!current(id))return;cancelSlow();if(!localError&&!local&&displayedState==='synced')return;last=new Date().toISOString();try{localStorage.setItem('eduqr-last-sync:'+id,last);}catch{}if(localError)return;local=false;paint('synced','Salvo e sincronizado às '+new Date(last).toLocaleTimeString('pt-BR'));},
  failed(id,pending){if(!current(id)||localError)return;cancelSlow();paint(pending&&local?'pending':'error',pending&&local?'Salvo neste aparelho · sincronização pendente':'Não foi possível confirmar a sincronização','Tente sincronizar novamente.',true);},
  conflict(id){if(!current(id)||localError)return;cancelSlow();paint('error','Sincronização precisa de revisão','Confira o aviso de sincronização antes de continuar.');},
  remotePending(id){if(!current(id)||localError)return;cancelSlow();paint('pending','Há uma atualização disponível','Conclua a edição e sincronize para conferir.',true);},
  offline(id,pending){if(!current(id)||localError)return;cancelSlow();paint('pending',pending&&local?'Salvo neste aparelho · aguardando conexão':'Sem conexão · sincronização não confirmada','',true);},
  finish(id){if(!current(id))return;cancelSlow();syncing=false;const button=el('teacherSaveRetry');if(button)button.disabled=false;},
  receipt(){if(!receiptOpen||localError)return '';receiptOpen=false;return 'Salvo neste aparelho · aguardando sincronização.';},
  setRetry(fn){retry=fn;}
 };
 window.EduQRSaveFeedback=api;
})();
