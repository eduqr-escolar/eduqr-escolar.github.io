(function(root){
 'use strict';
 const C=root.EduQRCore,I=root.EduQRLessonImport;
 function parse(text){
  const raw=String(text??'');if(!raw.trim())throw Error('Cole as datas e os conteúdos das aulas.');
  const rows=I.csv(raw,raw.includes('\t')?'\t':null).filter(r=>r.some(v=>String(v??'').trim()));
  const header=(rows[0]||[]).map(C.norm),hasDate=header.includes('data');
  const contentIndex=header.findIndex(s=>['conteudo','conteudos','objetos de conhecimento'].includes(s));
  let result;
  if(hasDate&&contentIndex>=0){
   const normalized=[...rows[0]];normalized[contentIndex]='Objetos de Conhecimento';result=I.table('Aulas coladas',[normalized,...rows.slice(1)]);
  }else if(rows.every(r=>r.length===2))result=I.table('Aulas coladas',[['DATA','Objetos de Conhecimento'],...rows]);
  else result=I.paste(raw);
  if(!result?.rows.length)throw Error('Nenhuma aula encontrada.');
  if(result.rows.length>100)throw Error('Cole até 100 datas por execução.');
  if(result.rows.some(r=>!r.date))throw Error('Há datas inválidas. Use dia/mês/ano.');
  return result.rows;
 }
 root.EduQRSimpleInput=Object.freeze({parse});
})(globalThis);
