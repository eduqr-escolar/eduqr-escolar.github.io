/* Conferência local de pacote exportado e cópia independente de destino.
   Não acessa SIAGE, não escreve no destino e não persiste dados. */
(function(root,factory){const api=typeof module==='object'&&module.exports?factory(require('./core'),require('./workflows'),require('./attendance'),require('./assist')):factory(root.EduQRConnect,root.ConnectWorkflows,root.ConnectAttendance,root.ConnectAssist);if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectReview=api})(globalThis,function(C,W,A,S){
 'use strict';
 const columns={grades:['Nome','Matrícula','Nota'],attendance:['Nome','Matrícula','Frequência'],lessons:['Data','Aula','Conteúdo','Tipo']};
 const clean=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
 const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 function parsePackage(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>1048576)throw Error('Arquivo acima de 1 MB.');
  let p;try{p=JSON.parse(text.replace(/^\uFEFF/,''))}catch{throw Error('JSON inválido.')}
  return p?.kind==='lessons'?W.validateLessons(p):p?.kind==='attendance'?A.validatePackage(p):C.validate(p);
 }
 function parseScope(kind,s){
  if(!Object.hasOwn(columns,kind)||!s||!clean(s.className,100)||!clean(s.subject,100)||!Number.isInteger(s.year)||s.year<2000||s.year>2100||!['1','2','3','4'].includes(s.period))throw Error('Informe turma, disciplina, ano e bimestre do destino.');
  const out={className:s.className,subject:s.subject,year:s.year,period:s.period};
  if(kind==='grades'){if(!Object.hasOwn(C.label,s.field))throw Error('Selecione o campo de nota do destino.');out.field=s.field}
  if(kind==='attendance'){if(!dateOK(s.date)||Number(s.date.slice(0,4))!==s.year||!Number.isInteger(s.slot)||s.slot<1||s.slot>20)throw Error('Informe data e horário da frequência no destino.');out.date=s.date;out.slot=s.slot}
  return out;
 }
 function parseTarget(kind,scope,text){
  const validatedScope=parseScope(kind,scope);
  if(typeof text!=='string'||new TextEncoder().encode(text).length>1048576)throw Error('Lista de destino acima de 1 MB.');
  const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
  while(lines.length&&lines[lines.length-1]==='')lines.pop();
  const head=lines.shift()||'',separator=head.includes('\t')?'\t':';';
  const headers=head.split(separator).map(x=>x.trim());
  if(JSON.stringify(headers)!==JSON.stringify(columns[kind]))throw Error('Cabeçalho esperado: '+columns[kind].join(' | ')+'.');
  if(!lines.length||lines.length>1000)throw Error('Cole de 1 a 1000 registros do destino.');
  const keys=new Set();
  const rows=lines.map((line,i)=>{
   const fail=m=>{throw Error('Linha '+(i+2)+': '+m)};
   const cells=line.split(separator).map(x=>x.trim());
   if(cells.length!==headers.length)fail('quantidade de colunas incorreta. Mantenha a coluna vazia com seu separador.');
   if(kind==='lessons'){
    const [date,slotRaw,title,category]=cells;
    if(!dateOK(date)||Number(date.slice(0,4))!==validatedScope.year||!/^(?:[1-9]|1[0-9]|20)$/.test(slotRaw))fail('data ISO (AAAA-MM-DD) ou aula inválida.');
    if((title||category)&&(!clean(title,500)||!clean(category,100)))fail('conteúdo e tipo devem estar ambos preenchidos ou ambos vazios.');
    const slot=Number(slotRaw),k=date+'|'+slot;
    if(keys.has(k))fail('data e aula duplicadas.');keys.add(k);
    return {date,slot,value:title?{title,category}:null};
   }
   const [name,registration,raw]=cells;
   if(!clean(name,250)||!clean(registration,100)||/^[=+@-]/.test(registration))fail('nome ou matrícula inválida.');
   if(keys.has(registration))fail('matrícula duplicada.');keys.add(registration);
   let value=null;
   if(raw&&kind==='grades'){
    if(!/^(?:[0-9](?:[.,][0-9])?|10(?:[.,]0)?)$/.test(raw))fail('nota inválida; use 0 a 10, com até uma casa decimal, ou deixe em branco.');
    value=Number(raw.replace(',','.'));
   }
   if(raw&&kind==='attendance'){
    const labels={presente:'present',falta:'absent'};
    const k=raw.toLocaleLowerCase('pt-BR');
    if(!Object.hasOwn(labels,k))fail('use Presente, Falta ou deixe em branco.');
    value=labels[k];
   }
   return {name,registration,value};
  });
  return {mode:'simulation',kind,scope:validatedScope,rows};
 }
 function compare(p,scope,text){
  const target=parseTarget(p.kind,scope,text),plan=S.plan(p,target),key=r=>p.kind==='lessons'?r.date+'|'+r.slot:r.registration;
  const found=new Map(target.rows.map(r=>[key(r),r]));
  const rows=plan.rows.map(r=>({...r,targetLabel:p.kind==='lessons'?(found.has(r.key)?r.label:''):(found.get(r.key)?.name||'')}));
  const used=new Set(rows.map(r=>r.key)),extras=target.rows.filter(r=>!used.has(key(r)));
  return {kind:plan.kind,scope:plan.scope,ready:plan.ready,same:plan.same,blocked:plan.blocked,extra:plan.extra,omitted:p.kind==='grades'?plan.package.omitted:0,rows,extras};
 }
 return {columns,parsePackage,parseScope,parseTarget,compare};
});
