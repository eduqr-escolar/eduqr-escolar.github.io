/* Motor de conferência e preenchimento de um destino simulado. Sem acesso a páginas externas. */
(function(root,factory){const api=typeof module==='object'&&module.exports?factory(require('./core'),require('./workflows'),require('./attendance')):factory(root.EduQRConnect,root.ConnectWorkflows,root.ConnectAttendance);if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectAssist=api})(globalThis,function(C,W,A){
 'use strict';
 const norm=s=>s.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
 const clean=(s,max=250)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
 const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 const fields=k=>['className','subject','year','period',...(k==='grades'?['field']:k==='attendance'?['date','slot']:[])];
 const validatePackage=p=>p?.kind==='lessons'?W.validateLessons(p):p?.kind==='attendance'?A.validatePackage(p):C.validate(p);
 const key=(k,r)=>k==='lessons'?r.date+'|'+r.slot:r.registration;
 const empty=v=>v===null;
 const value=(k,r)=>k==='grades'?r.grade:k==='attendance'?r.status:{title:r.title,category:r.category};
 const validValue=(k,v)=>v===null||(k==='grades'?typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10&&Math.abs(v*10-Math.round(v*10))<1e-7:k==='attendance'?['present','absent'].includes(v):!!v&&clean(v.title,500)&&clean(v.category,100));
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function validateTarget(t,p){
  if(!t||t.mode!=='simulation'||t.kind!==p.kind||!t.scope||!Array.isArray(t.rows)||t.rows.length<1||t.rows.length>1000)throw Error('Destino simulado inválido.');
  const scope={};for(const f of fields(p.kind)){scope[f]=t.scope[f];if(scope[f]!==p.scope[f])throw Error('Contexto diferente: '+f+'. Confira o destino.')}
  const keys=new Set(),rows=t.rows.map(r=>{
   if(!r||!validValue(p.kind,r.value))throw Error('Valor de destino inválido.');
   const id=key(p.kind,r);
   if(p.kind==='lessons'){if(!date(r.date)||Number(r.date.slice(0,4))!==scope.year||!Number.isInteger(r.slot)||r.slot<1||r.slot>20)throw Error('Data/horário de destino inválido.')}
   else if(!clean(r.registration,100)||!clean(r.name))throw Error('Matrícula ou nome de destino inválido.');
   if(keys.has(id))throw Error('Identificador duplicado no destino.');keys.add(id);
   const v=r.value===null?null:p.kind==='lessons'?{title:r.value.title,category:r.value.category}:r.value;
   return p.kind==='lessons'?{date:r.date,slot:r.slot,value:v}:{registration:r.registration,name:r.name,value:v};
  });return {mode:'simulation',kind:p.kind,scope,rows};
 }
 function plan(raw,target){
  const p=validatePackage(raw),t=validateTarget(target,p),byKey=new Map(t.rows.map(r=>[key(p.kind,r),r]));
  const rows=p.rows.map(r=>{
   const id=key(p.kind,r),dest=byKey.get(id),next=value(p.kind,r);
   const status=!id?'missing':!dest?'notFound':p.kind!=='lessons'&&norm(dest.name)!==norm(r.name)?'nameMismatch':equal(dest.value,next)?'same':empty(dest.value)?'ready':'conflict';
   return {key:id,label:p.kind==='lessons'?r.date+' · '+r.slot+'ª aula':r.name,current:dest?.value??null,next,status};
  });
  const blocked=rows.filter(r=>!['ready','same'].includes(r.status)).length;
  return {kind:p.kind,scope:t.scope,rows,blocked,ready:rows.filter(r=>r.status==='ready').length,same:rows.filter(r=>r.status==='same').length,extra:t.rows.filter(r=>!rows.some(x=>x.key===key(p.kind,r))).length,snapshot:t,package:p};
 }
 function apply(raw,target,preview,confirmed){
  if(confirmed!==true)throw Error('Confirmação explícita necessária.');
  const current=plan(raw,target);
  if(!preview||!equal(current,preview))throw Error('Dados mudaram. Faça nova conferência.');
  if(current.blocked||!current.ready)throw Error('Não há preenchimento seguro. Resolva todas as pendências.');
  const next=new Map(current.rows.filter(r=>r.status==='ready').map(r=>[r.key,r.next]));
  const after={...current.snapshot,rows:current.snapshot.rows.map(r=>next.has(key(current.kind,r))?{...r,value:next.get(key(current.kind,r))}:r)};
  return {after,undo:{before:current.snapshot,after,package:current.package}};
 }
 function undo(target,receipt,confirmed){
  if(confirmed!==true||!receipt)throw Error('Confirme a reversão da simulação.');
  const now=validateTarget(target,receipt.package);
  if(!equal(now,receipt.after))throw Error('Destino mudou após o preenchimento. Reversão bloqueada.');
  return receipt.before;
 }
 return {plan,apply,undo};
});
