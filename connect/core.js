/* EduQR Connect — interoperabilidade local, sem chamadas de rede. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EduQRConnect=api})(globalThis,function(){
 'use strict';
 const VERSION=1,MAX=1000,fields=['media','av1','av2','av3','rec1','rec2','rec3'];
 const label={media:'Média bimestral',av1:'Avaliação 1',av2:'Avaliação 2',av3:'Avaliação 3',rec1:'Recuperação 1',rec2:'Recuperação 2',rec3:'Recuperação 3'};
 const clean=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n&&!/[\u0000-\u001f\u007f]/.test(v);
 const validNote=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=10;
 function validate(p){
  if(!p||p.format!=='eduqr-connect'||p.version!==VERSION||p.kind!=='grades'||!p.scope)throw Error('Arquivo EduQR Connect incompatível.');
  const s=p.scope;
  if(!clean(s.className,100)||!clean(s.subject,100)||!Number.isInteger(s.year)||s.year<2000||s.year>2100||!['1','2','3','4'].includes(s.period)||!fields.includes(s.field))throw Error('Turma, disciplina, ano, bimestre ou campo inválido.');
  if(!Array.isArray(p.rows)||!p.rows.length||p.rows.length>MAX)throw Error('Quantidade de registros inválida.');
  const keys=new Set(), ids=new Set();
  for(const r of p.rows){
   if(!r||!clean(r.name,250)||!clean(r.studentId,100)||typeof r.registration!=='string'||(r.registration!==''&&!clean(r.registration,100))||!validNote(r.grade)||Math.abs(r.grade*10-Math.round(r.grade*10))>1e-7)throw Error('Registro inválido.');
   if(ids.has(r.studentId))throw Error('Estudante duplicado.');ids.add(r.studentId);
   if(r.registration){if(keys.has(r.registration))throw Error('Matrícula duplicada.');keys.add(r.registration)}
  }
  if(!Number.isInteger(p.omitted)||p.omitted<0||p.omitted+p.rows.length>MAX)throw Error('Contagem inválida.');
  return {format:p.format,version:VERSION,kind:'grades',scope:{className:s.className,subject:s.subject,year:s.year,period:s.period,field:s.field},rows:p.rows.map(r=>({studentId:r.studentId,name:r.name,registration:r.registration,grade:r.grade})),omitted:p.omitted};
 }
 function prepare(c,rows,field,R){
  if(!fields.includes(field)||!Array.isArray(rows)||rows.length>MAX||!c||!['1','2','3','4'].includes(c.period))throw Error('Selecione um bimestre e o campo da nota.');
  const out=[];let omitted=0;
  for(const row of rows){
   const block=row.stored?.draft?.[c.period];
   const raw=field==='media'?R.bim(block,c.year):block?.ex?.[Number(field.slice(-1))-1]?.[field.startsWith('av')?'n':'r'];
   if(raw==null){omitted++;continue}
   if(!R.valid(raw))throw Error('Nota inválida; revise antes de exportar.');
   out.push({studentId:String(row.s.id),name:String(row.s.nome).trim(),registration:String(row.s.matricula??'').trim(),grade:R.round(raw)});
  }
  if(!out.length)throw Error('Nenhuma nota salva nesse campo.');
  return validate({format:'eduqr-connect',version:VERSION,kind:'grades',scope:{className:c.turma,subject:c.subject,year:c.year,period:c.period,field},rows:out,omitted});
 }
 const stats=p=>({total:p.rows.length,matched:p.rows.filter(r=>r.registration).length,missing:p.rows.filter(r=>!r.registration).length,omitted:p.omitted});
 return {prepare,validate,stats,label};
});
