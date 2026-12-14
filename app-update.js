/* Manual refresh: never clears localStorage, sessionStorage or school records. */
(()=>{const button=document.getElementById('appUpdate');if(!button)return;
const status=document.getElementById('appUpdateStatus');
const say=t=>{status.textContent=t};
let updating=false;
function blocked(){const page=location.pathname;
 if(page.endsWith('/provas.html'))return typeof busy!=='undefined'&&(busy||reading||(typeof keyLibraryBusy!=='undefined'&&keyLibraryBusy)||stream||source||launchPending.size||$('editPanel')&&!$('editPanel').hidden);
 if(page.endsWith('/notas.html'))return typeof busy!=='undefined'&&(busy||changed);
 return typeof busy!=='undefined'&&(busy||dirty||scanner||scanOpening||panelChanging||portalBusy);
}
async function refresh(){if(updating)return;if(!navigator.onLine){say('Conecte-se à internet para atualizar.');return}if(blocked()){say('Finalize a leitura ou salve e sincronize os registros antes de atualizar.');return}
 if(!confirm('Atualizar o EduQR agora? Salve os formulários em edição antes de continuar. Seus registros e sua sessão serão preservados.'))return;
 updating=true;button.disabled=true;say('Verificando atualização...');
 try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});await reg.update();
 const worker=reg.installing;if(worker)await new Promise((resolve,reject)=>{let timer;const check=()=>{if(['installed','activated','redundant'].includes(worker.state)){clearTimeout(timer);worker.removeEventListener('statechange',check);worker.state==='redundant'?reject(Error('Atualização indisponível.')):resolve()}};timer=setTimeout(()=>{worker.removeEventListener('statechange',check);reject(Error('Verificação demorou demais.'))},15000);worker.addEventListener('statechange',check);check()});
 if(blocked())throw Error('Finalize a operação atual antes de atualizar.');
 if(reg.waiting){const pending=reg.waiting;await new Promise((resolve,reject)=>{let timer;const check=()=>{if(pending.state==='activated'){clearTimeout(timer);pending.removeEventListener('statechange',check);resolve()}else if(pending.state==='redundant'){clearTimeout(timer);pending.removeEventListener('statechange',check);reject(Error('Atualização indisponível.'))}};timer=setTimeout(()=>{pending.removeEventListener('statechange',check);reject(Error('Não foi possível ativar a atualização.'))},15000);pending.addEventListener('statechange',check);pending.postMessage({type:'EDUQR_ACTIVATE'});check()})}}
 if(blocked())throw Error('Finalize a operação atual antes de atualizar.');
 const url=new URL(location.href);url.searchParams.set('eduqr_refresh',String(Date.now()));say('Recarregando...');location.replace(url.href);
 }catch(e){say(e.message||'Não foi possível atualizar. Tente novamente.');updating=false;button.disabled=false}}
 button.addEventListener('click',refresh);
})();