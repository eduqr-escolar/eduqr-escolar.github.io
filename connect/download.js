/* Ação comum de preparação com conferência de histórico. */
async function connectPrepareDownload({p,owner,filename,message,isCurrent}){
 const H=ConnectHistory,keys=await H.identify(p,owner);
 const perform=()=>{
  if(!isCurrent())throw Error('A tela ou a conta mudou. Prepare o arquivo novamente.');
  let history=H.load(localStorage,owner),repeated=H.compare(history,keys);
  const warning=repeated?'\n\nATENÇÃO: '+repeated+' registro(s) já apareceram em arquivo preparado neste navegador. Isso não comprova envio ao SIAGE. Confira antes de preparar novamente. Deseja continuar, inclusive com os repetidos?':'';
  if(!confirm(message+warning))return {cancelled:true};
  if(!isCurrent())throw Error('A tela ou a conta mudou. Prepare o arquivo novamente.');
  // Releitura no mesmo bloqueio; nenhum dado escolar é gravado no banco.
  const latest=H.load(localStorage,owner);if(H.compare(latest,keys)!==repeated)throw Error('O histórico mudou. Revise a preparação novamente.');
  const next=H.add(latest,p,keys,new Date().toISOString(),crypto.randomUUID());
  // Se não houver armazenamento seguro, interromper antes de gerar o arquivo.
  H.save(localStorage,owner,next);
  const url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);
  try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
  document.getElementById('connectHistoryPanel')?.refreshConnectHistory?.();
  return {cancelled:false,repeated};
 };
 // Serializa ações entre abas quando Web Locks estiver disponível.
 return navigator.locks?.request?navigator.locks.request(H.key(owner),perform):perform();
}
