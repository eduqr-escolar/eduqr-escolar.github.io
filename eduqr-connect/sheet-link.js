/* Optional, user-triggered Google Sheets download. No login, cookies or writeback. */
(function(root){
 'use strict';
 const ORIGINS=['https://docs.google.com/*','https://*.googleusercontent.com/*'],MAX_BYTES=8*1024*1024;
 function parse(raw){
  let url;try{url=new URL(String(raw).trim());}catch{throw Error('Cole o link completo do Google Planilhas.');}
  const match=url.pathname.match(/^\/spreadsheets\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{20,180})(?:\/(?:edit|view|htmlview|export))?\/?$/);
  if(url.origin!=='https://docs.google.com'||url.username||url.password||!match)throw Error('Use um link https://docs.google.com/spreadsheets/d/… do Google Planilhas.');
  const gid=new URLSearchParams(url.hash.slice(1)).get('gid')||url.searchParams.get('gid');
  if(gid&&!/^\d{1,20}$/.test(gid))throw Error('A identificação da aba no link não é válida.');
  return {id:match[1],url:'https://docs.google.com/spreadsheets/d/'+match[1]+'/edit'+(gid?'#gid='+gid:''),exportUrl:'https://docs.google.com/spreadsheets/d/'+match[1]+'/export?format=xlsx'};
 }
 async function download(source,{fetchFn=root.fetch,timeoutMs=30000}={}){
  const checked=parse(source.url),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchFn(checked.exportUrl,{method:'GET',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});
   if([401,403].includes(response.status))throw Error('Esta planilha exige acesso à conta Google. Use a importação por Excel ou CSV; não é necessário mudar o compartilhamento.');
   if(!response.ok)throw Error('O Google não disponibilizou a planilha (HTTP '+response.status+'). Tente depois ou importe o arquivo.');
   if(response.url){const final=new URL(response.url);if(final.protocol!=='https:'||!(final.hostname==='docs.google.com'||final.hostname.endsWith('.googleusercontent.com')))throw Error('O link não retornou um arquivo de planilha. Use Excel ou CSV.');}
   if(Number(response.headers.get('content-length'))>MAX_BYTES)throw Error('A planilha excede 8 MB. Importe uma versão menor por arquivo.');
   const type=response.headers.get('content-type')||'';
   if(/text\/html|application\/json/i.test(type))throw Error('O Google retornou uma página de acesso, não a planilha. Use Excel ou CSV.');
   const chunks=[];let total=0;
   if(response.body?.getReader){const reader=response.body.getReader();try{while(true){const r=await reader.read();if(r.done)break;total+=r.value.length;if(total>MAX_BYTES){await reader.cancel();throw Error('A planilha excede 8 MB.');}chunks.push(r.value);}}finally{reader.releaseLock();}}
   else {const bytes=new Uint8Array(await response.arrayBuffer());total=bytes.length;if(total>MAX_BYTES)throw Error('A planilha excede 8 MB.');chunks.push(bytes);}
   const bytes=new Uint8Array(total);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
   if(bytes[0]!==80||bytes[1]!==75)throw Error('O link não retornou um Excel válido. Use a importação por arquivo.');
   const sheets=root.EduQRLessonImport.xlsx(bytes);
   if(!sheets.length)throw Error('Não encontrei abas com DATA, AULAS e Objetos de Conhecimento.');
   return {sheets,source:{kind:'google',url:checked.url,fetchedAt:Date.now()}};
  }catch(e){if(e.name==='AbortError')throw Error('A leitura demorou mais de 30 segundos. Tente novamente ou importe Excel/CSV.');if(e instanceof TypeError)throw Error('Não foi possível ler a planilha. Confira a internet e a permissão do Chrome; Excel e CSV continuam disponíveis.');throw e;}
  finally{clearTimeout(timer);}
 }
 function progress(previous,history={}){
  const prepared={};for(const [date,time] of Object.entries(history||{}))if(root.EduQRCore.validISO(date)&&Number.isFinite(time)&&time>0)prepared[date]=time;
  for(const row of Array.isArray(previous)?previous:[])if(root.EduQRCore.validISO(row.date)&&Number.isFinite(row.preparedAt)&&row.preparedAt>0)prepared[row.date]=Math.max(prepared[row.date]||0,row.preparedAt);
  return prepared;
 }
 function mergeRows(previous,incoming,history={}){
  const prepared=progress(previous,history);
  return incoming.map(row=>{const copy=JSON.parse(JSON.stringify(row));if(prepared[copy.date])copy.preparedAt=Math.max(copy.preparedAt||0,prepared[copy.date]);return copy;});
 }
 function difference(previous,incoming){
  const before=new Map((previous||[]).map(r=>[r.date,r])),after=new Map(incoming.map(r=>[r.date,r]));let added=0,changed=0;
  const values=r=>JSON.stringify([r.quantity,r.content,r.mode,r.type,r.method,r.observations,r.sheetRegistered,r.errors]);
  for(const [date,row] of after){if(!before.has(date))added++;else if(values(row)!==values(before.get(date)))changed++;}
  return {added,changed,removed:[...before.keys()].filter(k=>!after.has(k)).length};
 }
 root.EduQRSheetLink=Object.freeze({parse,download,progress,mergeRows,difference,ORIGINS});
})(globalThis);
