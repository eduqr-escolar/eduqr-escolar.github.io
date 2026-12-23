/* Local frequency planning only. No portal writes or student information. */
(function(root){
 'use strict';
 const pad=n=>String(n).padStart(2,'0');
 function date(value,year){
  const raw=String(value).trim(),br=raw.match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2})$/);
  const iso=br?br[3]+'-'+pad(br[2])+'-'+pad(br[1]):raw;
  if(!/^20\d{2}-\d{2}-\d{2}$/.test(iso))throw Error('Data inválida: '+raw);
  const d=new Date(iso+'T12:00:00Z');
  if(isNaN(d)||d.toISOString().slice(0,10)!==iso)throw Error('Data inválida: '+raw);
  if(Number(iso.slice(0,4))!==Number(year))throw Error('Use apenas datas do ano letivo '+year+'.');
  return iso;
 }
 function times(value,allowEmpty=false){
  const raw=Array.isArray(value)?value.map(String):String(value).trim().split(/\s*(?:[,;]|\s+e\s+)\s*/);
  if(!raw.length||raw.length===1&&raw[0]===''){if(allowEmpty)return [];throw Error('Selecione pelo menos um tempo.');}
  const result=raw.map(v=>{
   const match=String(v).trim().match(/^([1-9])\s*[º°ª.]?\s*(?:tempos?)?$/i);
   if(!match)throw Error('Informe os tempos de 1º a 9º, separados por vírgula.');
   return Number(match[1]);
  });
  return [...new Set(result)].sort((a,b)=>a-b);
 }
 function parse(text,year,defaults=[]){
  const plan={};
  const lines=String(text).replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(!lines.length)throw Error('Cole as datas e os tempos antes de adicionar.');
  for(const [index,line] of lines.entries()){
   const cells=line.split(/[\t;]/).map(s=>s.trim());
   if(index===0&&/^data$/i.test(cells[0])){
    if(cells.length>2||cells.length===2&&!/^tempos?$/i.test(cells[1]))throw Error('Use somente as colunas Data e Tempos.');
    continue;
   }
   const day=date(cells[0],year),selected=times(cells.length>1?cells.slice(1).join(','):defaults);
   plan[day]=times([...(plan[day]||[]),...selected]);
  }
  if(!Object.keys(plan).length)throw Error('Nenhuma data informada.');
  return plan;
 }
 function restore(value,year){
  if(value===undefined||value===null)return {};
  if(value.version!==1||!value.dates||typeof value.dates!=='object'||Array.isArray(value.dates))throw Error('O planejamento salvo não foi reconhecido.');
  const plan={};
  for(const [day,selected] of Object.entries(value.dates)){
   if(!Array.isArray(selected))throw Error('Os tempos salvos não foram reconhecidos.');
   plan[date(day,year)]=times(selected,true);
  }
  return plan;
 }
 const api=Object.freeze({date,times,parse,restore});
 root.EduQRAttendancePlan=api;
 if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
