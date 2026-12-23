/* Runs only after the user's explicit check/fill action. Never submits a form. */
function eduqrGradePage(request){
 'use strict';
 request=request||{};
 const fail=reason=>({ok:false,reason}),normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
 if(location.origin!=='https://professor.see.pb.gov.br'||!/\/novo-registro-avaliacoes\/(?:editar|registrar|cadastrar)(?:\/|$)/.test(location.pathname))return fail('Abra a tela de preenchimento de notas da turma no SIAGE.');
 const visible=el=>el.isConnected&&!el.closest('[hidden],[aria-hidden="true"]')&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden'&&el.getClientRects().length>0;
 const text=normalize(document.body.innerText||document.body.textContent);
 if(!text.includes('estudantes')||!text.includes('unidade')||!text.includes('global')||!text.includes('media'))return fail('Os cabeçalhos de notas não foram reconhecidos nesta tela.');
 if([...document.querySelectorAll('[role="dialog"],.modal.show,.swal2-popup,input[type="password"]')].some(visible))return fail('Feche a janela aberta no SIAGE antes de conferir as notas.');
 const allowed=el=>el.tagName==='INPUT'&&['text','number','tel',''].includes(el.getAttribute('type')||'')&&visible(el);
 const writable=el=>allowed(el)&&!el.disabled&&!el.readOnly;
 function studentName(container,first){
  const walker=document.createTreeWalker(container,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);let prefix='',node;
  while((node=walker.nextNode())){if(node===first)break;if(node.nodeType===Node.TEXT_NODE&&node.parentElement&&!node.parentElement.closest('script,style,[hidden]'))prefix+=' '+node.textContent;}
  const name=prefix.replace(/\b(?:NOTA|REC\s*\/\s*REP)\b/gi,' ').replace(/\s+/g,' ').trim();
  return /^[\p{L}\p{M}\s.'’\-]+$/u.test(name)&&normalize(name).split(' ').length>=2?name:null;
 }
 const candidates=[...document.querySelectorAll('input')].filter(writable),containers=new Set(),rows=[];
 for(const input of candidates){
  let parent=input.parentElement;
  while(parent&&parent!==document.body){
   const inputs=[...parent.querySelectorAll('input')].filter(allowed),edits=inputs.filter(writable);
   if(edits.length>7)break;
   if(edits.length===7&&inputs.length===8&&!writable(inputs[7])&&inputs.slice(0,7).every(writable)&&studentName(parent,inputs[0])){containers.add(parent);break}parent=parent.parentElement;
  }
 }
 for(const container of containers){
  const inputs=[...container.querySelectorAll('input')].filter(allowed);
  const name=studentName(container,inputs[0]);
  rows.push({name,inputs});
 }
 if(!rows.length||rows.length>1000)return fail('A estrutura de notas não foi reconhecida. Nenhum campo foi alterado.');
 const students=rows.map((row,index)=>({index,name:row.name,values:row.inputs.slice(0,7).map(input=>input.value)}));
 const firstName=normalize(rows[0].name),context=text.slice(0,text.indexOf(firstName));
 const signature=JSON.stringify({url:location.href,context,selection:[...document.querySelectorAll('select')].filter(visible).map(e=>[e.name,e.id,e.value]),students});
 if(request.mode!=='fill')return {ok:true,signature,students};
 if(request.signature!==signature)return fail('A turma, o período ou as notas mudaram. Clique em Conferir estudantes novamente.');
 if(!Array.isArray(request.actions)||!request.actions.length||request.actions.length>7000)return fail('Nenhuma nota válida para preencher.');
 const keys=new Set(),targets=[];
 for(const action of request.actions){
  const row=rows[action.index],key=action.index+'|'+action.column;
  if(!row||!Number.isInteger(action.column)||action.column<0||action.column>6||keys.has(key)||row.name!==action.name||typeof action.value!=='number'||!Number.isFinite(action.value)||action.value<0||action.value>10||Math.round(action.value*10)!==action.value*10)return fail('O preenchimento não passou pela conferência. Confira os estudantes novamente.');
  const input=row.inputs[action.column];if(!writable(input)||input.value!==action.before)return fail('Uma nota mudou após a conferência. Confira novamente.');keys.add(key);targets.push({input,action});
 }
 let filled=0;
 try{
  const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  for(const {input,action} of targets){
   if(location.href!==JSON.parse(signature).url||!writable(input)||input.value!==action.before)throw Error('A tela mudou durante o preenchimento.');
   const value=input.type==='number'?String(action.value):action.value.toFixed(1).replace('.',',');
   setter.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));input.dispatchEvent(new Event('blur',{bubbles:true}));
   if(Number(input.value.replace(',','.'))!==action.value)throw Error('O SIAGE não manteve uma das notas preenchidas.');filled++;
  }
  return {ok:true,filled,reason:'Notas preenchidas no formulário. Confira e salve manualmente no SIAGE.'};
 }catch(e){return {ok:false,filled,reason:e.message+' '+filled+' campo(s) preenchido(s). Confira o SIAGE antes de repetir.'};}
}
if(typeof module!=='undefined')module.exports=eduqrGradePage;
