/* Sincronização opt-in por módulo. Nunca combina ou sobrescreve conflitos. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectSync=api})(globalThis,function(){
 'use strict';
 const modules=['timetable','attendance','history'];
 const goodRevision=x=>Number.isSafeInteger(x)&&x>0;
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const key=(owner,module)=>{if(typeof owner!=='string'||!owner.trim()||owner.length>150||!modules.includes(module))throw Error('Conta ou módulo inválido.');return 'eduqr-connect-sync:v1:'+owner+':'+module};
 const stable=x=>Array.isArray(x)?x.map(stable):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
 async function digest(payload,cryptoApi=globalThis.crypto){
  const text=JSON.stringify(stable(payload));if(!cryptoApi?.subtle)throw Error('Sincronização exige HTTPS.');
  const bytes=await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(text));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 }
 function meta(storage,owner,module){const raw=storage.getItem(key(owner,module));if(raw===null)return null;const m=JSON.parse(raw);if(!goodRevision(m.revision)||!hex(m.hash))throw Error('Metadados de sincronização inválidos; registros preservados.');return {revision:m.revision,hash:m.hash}}
 function mark(storage,owner,module,revision,hash){if(!goodRevision(revision)||!hex(hash))throw Error('Revisão inválida.');storage.setItem(key(owner,module),JSON.stringify({revision,hash}))}
 function classify(localHash,remote,baseline,emptyHash){
  if(remote===null){if(baseline)return 'conflict';return localHash===emptyHash?'empty':'upload'}
  if(localHash===remote.hash)return 'synced';
  if(!baseline)return localHash===emptyHash?'download':'conflict';
  if(remote.revision<baseline.revision)return 'conflict';
  const localChanged=localHash!==baseline.hash,remoteChanged=remote.hash!==baseline.hash;
  if(localChanged&&!remoteChanged)return 'upload';
  if(!localChanged&&remoteChanged)return 'download';
  return 'conflict';
 }
 function makeAdapter(client,owner,module,validate){
  key(owner,module);
  const table='eduqr_connect_sync';
  const check=r=>{if(!r||!goodRevision(r.revision))throw Error('Revisão do servidor inválida.');return {revision:r.revision,payload:validate(r.payload)}};
  return {
   async read(){const {data,error}=await client.from(table).select('revision,payload').eq('owner',owner).eq('module',module).maybeSingle();if(error)throw Error('Sincronização indisponível na homologação. '+(error.message||''));return data===null?null:check(data)},
   async write(expected,payload){
    const value=validate(payload);
    if(new TextEncoder().encode(JSON.stringify(value)).length>1800000)throw Error('Arquivo excede o limite de sincronização. Dados locais preservados.');
    const result=expected===null?await client.from(table).insert({owner,module,revision:1,payload:value}).select('revision,payload').maybeSingle():await client.from(table).update({revision:expected+1,payload:value}).eq('owner',owner).eq('module',module).eq('revision',expected).select('revision,payload').maybeSingle();
    if(result.error||!result.data)throw Error('A versão remota mudou ou a gravação foi recusada. Confira novamente. Nenhum dado local foi substituído.');
    const out=check(result.data);if(out.revision!==(expected===null?1:expected+1))throw Error('Revisão inesperada do servidor. Confira novamente.');return out;
   }
  }
 }
 async function inspect({storage,owner,module,local,remote,cryptoApi}){
  const payload=local.load(storage,owner),localHash=await digest(payload,cryptoApi),emptyHash=await digest(local.empty(),cryptoApi),baseline=meta(storage,owner,module),r=await remote.read();
  const cloud=r?{revision:r.revision,payload:r.payload,hash:await digest(r.payload,cryptoApi)}:null;
  return {localHash,remote:cloud,action:classify(localHash,cloud,baseline,emptyHash)};
 }
 const sameCloud=(a,b)=>a===null?b===null:b!==null&&a.revision===b.revision&&a.hash===b.hash;
 async function sync({storage,owner,module,local,remote,preview,direction,isCurrent,cryptoApi}){
  if(!isCurrent())throw Error('Conta ou tela mudou.');
  const fresh=await inspect({storage,owner,module,local,remote,cryptoApi});
  if(!isCurrent()||!preview||fresh.localHash!==preview.localHash||!sameCloud(fresh.remote,preview.remote)||fresh.action!==preview.action)throw Error('Os dados mudaram; confira novamente.');
  if(direction==='ack'&&fresh.action==='synced'){mark(storage,owner,module,fresh.remote.revision,fresh.remote.hash);return 'synced'}
  if(direction!==fresh.action||!['upload','download'].includes(direction))throw Error('Conflito bloqueado. Preserve as duas versões.');
  if(direction==='upload'){
   const payload=local.load(storage,owner);if(await digest(payload,cryptoApi)!==fresh.localHash||!isCurrent())throw Error('Dados locais alterados.');
   const result=await remote.write(fresh.remote?.revision??null,payload);const hash=await digest(result.payload,cryptoApi);
   if(hash!==fresh.localHash||!isCurrent())throw Error('Não foi possível confirmar a mesma versão remota. Confira novamente.');
   mark(storage,owner,module,result.revision,hash);return 'uploaded';
  }
  if(await digest(local.load(storage,owner),cryptoApi)!==fresh.localHash||!isCurrent())throw Error('Dados locais alterados.');
  // A operação de leitura remota nunca modifica Supabase; aplica apenas o módulo.
  local.save(storage,owner,fresh.remote.payload);mark(storage,owner,module,fresh.remote.revision,fresh.remote.hash);return 'downloaded';
 }
 return {key,digest,meta,mark,classify,makeAdapter,inspect,sync};
});
