/* Associação manual e isolada de turmas. Nenhum vínculo autoriza lançamento. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectClassLinks=api})(globalThis,function(){
 'use strict';
 const ORIGIN='https://professor.see.pb.gov.br',PREFIX='/diario/minhas-turmas/listagem-turmas/turma/',YEAR=2027;
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const clean=(s,max=150)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f<>]/.test(s);
 const norm=s=>s.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
 const pairKey=x=>JSON.stringify([norm(x.className),norm(x.subject)]);
 const remoteKey=x=>JSON.stringify([norm(x.school),norm(x.stage),norm(x.className),norm(x.shift),norm(x.subject),norm(x.structure),x.semester]);
 function parseClassUrl(raw){
  if(typeof raw!=='string'||!raw.trim()||raw.length>500)throw Error('Cole o endereço da turma aberta no portal oficial.');
  let u;try{u=new URL(raw.trim())}catch{throw Error('Endereço da turma inválido.')}
  if(u.origin!==ORIGIN||u.username||u.password||u.search||u.hash||!u.pathname.startsWith(PREFIX))throw Error('Use o endereço HTTPS oficial do Diário, sem parâmetros.');
  const parts=u.pathname.slice(PREFIX.length).replace(/\/$/,'').split('/');
  if(!uuid.test(parts[0])||parts.length>2||parts.length===2&&!['visualizar-turma','registro-aula','frequencia','novo-registro-avaliacoes'].includes(parts[1]))throw Error('Abra a turma ou a listagem de aulas, frequência ou avaliações; não use o endereço de um registro individual.');
  return parts[0].toLowerCase();
 }
 function validLocal(x){
  if(!x||!clean(x.className,100)||!clean(x.subject,100))throw Error('Turma e disciplina do EduQR inválidas.');
  return {className:x.className,subject:x.subject};
 }
 function validRemote(x){
  if(!x||typeof x.classId!=='string'||!uuid.test(x.classId)||!clean(x.school,150)||!clean(x.stage,150)||!clean(x.className,150)||!clean(x.shift,50)||!clean(x.subject,100)||!clean(x.structure,150)||!['anual','1','2'].includes(x.semester))throw Error('Confira escola, etapa, turma, turno, componente, estrutura e semestre do SIAGE.');
  return {classId:x.classId.toLowerCase(),school:x.school,stage:x.stage,className:x.className,shift:x.shift,subject:x.subject,structure:x.structure,semester:x.semester};
 }
 function validateEntry(e){
  if(!e||e.year!==YEAR||e.confirmed!==true)throw Error('Vínculo precisa de conferência explícita para o ano 2027.');
  const local=validLocal(e.local),remote=validRemote(e.remote);
  if(norm(local.subject)!==norm(remote.subject))throw Error('Componente curricular divergente; associação bloqueada.');
  return {year:YEAR,local,remote,confirmed:true};
 }
 const empty=()=>({version:1,year:YEAR,revision:0,links:[]});
 function validate(data){
  if(!data||data.version!==1||data.year!==YEAR||!Number.isSafeInteger(data.revision)||data.revision<0||!Array.isArray(data.links)||data.links.length>200)throw Error('Cadastro de vínculos inválido.');
  const local=new Set(),remote=new Set(),ids=new Set();
  const links=data.links.map(raw=>{
   const e=validateEntry(raw),l=pairKey(e.local),r=remoteKey(e.remote),id=e.remote.classId;
   if(local.has(l))throw Error('Turma e disciplina do EduQR já vinculadas.');
   if(remote.has(r)||ids.has(id))throw Error('Turma do SIAGE já vinculada ou ambígua.');
   local.add(l);remote.add(r);ids.add(id);return e;
  });
  return {version:1,year:YEAR,revision:data.revision,links};
 }
 function active(entry,pairs){
  return Array.isArray(pairs)&&pairs.every(p=>p&&clean(p.className,100)&&clean(p.subject,100))&&pairs.filter(p=>p.className===entry.local.className&&p.subject===entry.local.subject).length===1&&pairs.filter(p=>pairKey(p)===pairKey(entry.local)).length===1;
 }
 function add(data,local,remote,year,confirmed,pairs){
  const state=validate(data),entry=validateEntry({local,remote,year,confirmed});
  if(!active(entry,pairs))throw Error('Turma ou disciplina não está disponível, ou é ambígua no EduQR.');
  return validate({...state,revision:state.revision+1,links:[...state.links,entry]});
 }
 function remove(data,local){
  const state=validate(data),l=pairKey(validLocal(local));
  if(!state.links.some(e=>pairKey(e.local)===l))throw Error('Vínculo não encontrado.');
  return validate({...state,revision:state.revision+1,links:state.links.filter(e=>pairKey(e.local)!==l)});
 }
 function find(data,scope,pairs){
  const state=validate(data);
  if(!scope||scope.year!==YEAR)return null;
  const e=state.links.find(x=>x.local.className===scope.className&&x.local.subject===scope.subject);
  return e&&active(e,pairs)?e:null;
 }
 function key(owner){if(!clean(owner,150))throw Error('Conta não identificada.');return 'eduqr-connect-class-links:v1:'+owner}
 function load(storage,owner){const raw=storage.getItem(key(owner));return raw===null?empty():validate(JSON.parse(raw))}
 // Compare-and-check por revisão: o painel aplica bloqueio Web Locks quando disponível.
 function save(storage,owner,next,expected){const v=validate(next),current=load(storage,owner);if(current.revision!==expected||v.revision!==expected+1)throw Error('Vínculos alterados em outra tela. Atualize e tente novamente.');storage.setItem(key(owner),JSON.stringify(v));return v}
 function exportLink(e){return {format:'eduqr-connect-class-link',version:1,link:validateEntry(e)}}
 function importLink(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>16384)throw Error('Arquivo de vínculo acima de 16 KB.');
  let raw;try{raw=JSON.parse(text)}catch{throw Error('JSON de vínculo inválido.')}
  if(raw?.format!=='eduqr-connect-class-link'||raw.version!==1)throw Error('Arquivo de vínculo incompatível.');
  return validateEntry(raw.link);
 }
 return {YEAR,parseClassUrl,empty,validate,add,remove,find,active,key,load,save,exportLink,importLink};
});
