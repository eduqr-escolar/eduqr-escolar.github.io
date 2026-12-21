/* Histórico local de preparação, não registro de envio ou recebimento do SIAGE. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectHistory=api})(globalThis,function(){
 'use strict';
 const clean=(s,max)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
 const hashOK=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
 const normalize=s=>s.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
 const fields=['media','av1','av2','av3','rec1','rec2','rec3'],limit=500,maxKeys=20000;
 const empty=()=>({version:1,events:[]});
 function validate(h){
  if(!h||h.version!==1||!Array.isArray(h.events)||h.events.length>limit)throw Error('Histórico local inválido.');
  let total=0;const distinct=new Set();
  const events=h.events.map(e=>{
   if(!e||!clean(e.id,100)||distinct.has(e.id)||!clean(e.at,40)||!Number.isFinite(Date.parse(e.at))||!['grades','lessons','attendance'].includes(e.kind)||!clean(e.className,100)||!clean(e.subject,100)||!Number.isInteger(e.year)||e.year<2000||e.year>2100||!['1','2','3','4'].includes(e.period)||e.status!=='prepared'||!Array.isArray(e.keys)||!e.keys.length||e.keys.length>1000||!e.keys.every(hashOK)||new Set(e.keys).size!==e.keys.length||!Number.isInteger(e.repeated)||e.repeated<0||e.repeated>e.keys.length)throw Error('Registro de histórico inválido.');
   if(e.kind==='grades'&&!fields.includes(e.field)||e.kind!=='grades'&&e.field!=='')throw Error('Campo do histórico inválido.');
   distinct.add(e.id);total+=e.keys.length;
   return {id:e.id,at:e.at,kind:e.kind,className:e.className,subject:e.subject,year:e.year,period:e.period,field:e.field,status:'prepared',keys:e.keys.slice(),repeated:e.repeated};
  });
  if(total>maxKeys)throw Error('Limite do histórico local atingido.');
  return {version:1,events};
 }
 function key(owner){if(!clean(owner,150))throw Error('Conta não identificada.');return 'eduqr-connect-history:v1:'+owner}
 function load(storage,owner){const raw=storage.getItem(key(owner));return raw===null?empty():validate(JSON.parse(raw))}
 function save(storage,owner,h){const v=validate(h);storage.setItem(key(owner),JSON.stringify(v));return v}
 function clear(storage,owner){storage.removeItem(key(owner))}
 async function digest(text,cryptoApi=globalThis.crypto){
  if(!cryptoApi?.subtle)throw Error('Histórico exige ambiente HTTPS seguro.');
  const bytes=await cryptoApi.subtle.digest('SHA-256',new TextEncoder().encode(text));return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
 }
 async function identify(p,owner,cryptoApi=globalThis.crypto){
  key(owner);
  if(!p||!['grades','lessons','attendance'].includes(p.kind)||!p.scope||!Array.isArray(p.rows)||!p.rows.length||p.rows.length>1000)throw Error('Pacote inválido.');
  const s=p.scope;
  const keys=await Promise.all(p.rows.map(r=>{
   // Não incluir nome, matrícula, nota ou conteúdo no histórico. Para aula,
   // o mesmo professor/data/horário é conferido, mesmo se turma ou origem mudou.
   const identity=p.kind==='grades'?['grade',s.year,s.period,normalize(s.subject),s.field,r.studentId]:p.kind==='attendance'?['attendance',s.date,s.slot,r.studentId]:['lesson',r.date,r.slot];
   return digest(JSON.stringify([owner,...identity]),cryptoApi);
  }));
  if(new Set(keys).size!==keys.length)throw Error('Registros repetidos no pacote.');
  return keys;
 }
 function compare(h,keys){
  const seen=new Set(h.events.flatMap(e=>e.keys));return keys.filter(k=>seen.has(k)).length;
 }
 function add(h,p,keys,at,id){
  const repeated=compare(h,keys),s=p.scope;
  return validate({version:1,events:[...h.events,{id,at,kind:p.kind,className:s.className,subject:s.subject,year:s.year,period:s.period,field:p.kind==='grades'?s.field:'',status:'prepared',keys,repeated}]});
 }
 function summary(h){return {packages:h.events.length,grades:h.events.filter(e=>e.kind==='grades').reduce((n,e)=>n+e.keys.length,0),lessons:h.events.filter(e=>e.kind==='lessons').reduce((n,e)=>n+e.keys.length,0),attendance:h.events.filter(e=>e.kind==='attendance').reduce((n,e)=>n+e.keys.length,0),repeated:h.events.reduce((n,e)=>n+e.repeated,0)}}
 return {empty,validate,key,load,save,clear,identify,compare,add,summary};
});
