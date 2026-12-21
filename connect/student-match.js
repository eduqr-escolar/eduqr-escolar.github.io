/* Conferência local de lista completa de turma. Identificação por matrícula + nome.
   Não associa por ordem, aproximação, nome sozinho ou suposição. */
(function(root,factory){const api=typeof module==='object'&&module.exports?factory(require('./class-links')):factory(root.ConnectClassLinks);if(typeof module==='object'&&module.exports)module.exports=api;else root.ConnectStudentMatch=api})(globalThis,function(L){
 'use strict';
 const maxBytes=1048576,clean=(s,n)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n&&!/[\u0000-\u001f\u007f]/.test(s);
 const registration=s=>s===''||clean(s,100)&&!/[;\t\r\n]/.test(s)&&!/^[=+@-]/.test(s);
 const norm=s=>s.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
 const size=s=>new TextEncoder().encode(s).length;
 function validateRoster(raw){
  if(!raw||raw.format!=='eduqr-connect-student-roster'||raw.version!==1||!Array.isArray(raw.students)||!raw.students.length||raw.students.length>1000)throw Error('Arquivo de estudantes incompatível.');
  const link=L.exportLink(raw.link).link,ids=new Set(),regs=new Set();
  const students=raw.students.map(r=>{
   if(!r||!clean(r.studentId,100)||!clean(r.name,250)||typeof r.registration!=='string'||!registration(r.registration)||ids.has(r.studentId)||r.registration&&regs.has(r.registration))throw Error('Cadastro de estudantes inválido ou com identificadores duplicados.');
   ids.add(r.studentId);if(r.registration)regs.add(r.registration);
   return {studentId:r.studentId,name:r.name,registration:r.registration};
  });
  return {format:raw.format,version:1,link,students};
 }
 function prepare(link,students){
  const p=validateRoster({format:'eduqr-connect-student-roster',version:1,link,students});
  if(size(JSON.stringify(p,null,2))>maxBytes)throw Error('Arquivo da turma acima de 1 MB.');
  return p;
 }
 function parse(text){
  if(typeof text!=='string'||size(text)>maxBytes)throw Error('Arquivo acima de 1 MB.');
  let raw;try{raw=JSON.parse(text.replace(/^\uFEFF/,''))}catch{throw Error('JSON inválido.')}
  return validateRoster(raw);
 }
 function parseDestination(text){
  if(typeof text!=='string'||size(text)>maxBytes)throw Error('Lista acima de 1 MB.');
  const lines=text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/);
  while(lines.at(-1)==='')lines.pop();
  const head=lines.shift()||'',sep=head.includes('\t')?'\t':';',cols=head.split(sep).map(s=>norm(s));
  const namesOnly=cols.length===1&&cols[0]==='nome';
  if(!namesOnly&&!(cols.length===2&&cols[0]==='nome'&&['matrícula','matricula'].includes(cols[1])))throw Error('Use cabeçalho Nome ou Nome;Matrícula.');
  if(!lines.length||lines.length>1000)throw Error('Liste de 1 a 1000 estudantes do destino.');
  const seen=new Set(),rows=lines.map((line,i)=>{
   const cells=line.split(sep).map(s=>s.trim()),name=cells[0],reg=namesOnly?'':cells[1];
   if(cells.length!==cols.length||!clean(name,250)||typeof reg!=='string'||!registration(reg))throw Error('Linha '+(i+2)+': nome ou matrícula inválida. Preserve a coluna de matrícula vazia.');
   if(reg&&seen.has(reg))throw Error('Linha '+(i+2)+': matrícula duplicada na lista de destino.');
   if(reg)seen.add(reg);return {name,registration:reg};
  });
  return {namesOnly,rows};
 }
 function compare(raw,text,confirmed){
  if(confirmed!==true)throw Error('Confirme que a lista corresponde à turma de destino informada.');
  const p=validateRoster(raw),dest=parseDestination(text),byReg=new Map(dest.rows.filter(r=>r.registration).map((r,i)=>[r.registration,r])),byName=new Map();
  for(const r of dest.rows){const k=norm(r.name);if(!byName.has(k))byName.set(k,[]);byName.get(k).push(r)}
  const used=new Set(),rows=p.students.map(s=>{
   const found=s.registration?byReg.get(s.registration):undefined,candidates=byName.get(norm(s.name))||[];
   let status,target=null;
   if(!s.registration){status='source-missing';}
   else if(found){target=found;status=norm(found.name)===norm(s.name)?'matched':'name-mismatch';if(status==='matched')used.add(found)}
   else if(candidates.length>1){status='ambiguous-name'}
   else if(candidates.length===1){target=candidates[0];status=target.registration?'registration-mismatch':'destination-missing'}
   else{status='not-found'}
   // Uma sugestão pelo nome jamais se torna correspondência.
   return {studentId:s.studentId,name:s.name,registration:s.registration,targetName:target?.name??'',targetRegistration:target?.registration??'',sameNameCandidates:candidates.length,status};
  });
  const matched=rows.filter(r=>r.status==='matched').length,extras=dest.rows.filter(r=>!used.has(r));
  return {total:rows.length,matched,blocked:rows.length-matched,unmatchedDestination:extras.length,namesOnly:dest.namesOnly,rows,extras};
 }
 return {prepare,parse,compare,parseDestination,validateRoster};
});
