/* Explicit, read-only support capture restricted to the time selector. */
function readAttendanceTimeDiagnostic(){
 'use strict';
 if(location.origin!=='https://professor.see.pb.gov.br'||!/^\/diario\/minhas-turmas\/listagem-turmas\/turma\/[^/]+\/frequencia\/cadastrar\/?$/.test(location.pathname))return {ok:false,reason:'Abra um novo formulário de Frequência no SIAGE e abra a lista Tempo.'};
 const root=document.getElementById('mutiselect-tempo');
 if(!root)return {ok:false,reason:'O campo Tempo não foi encontrado na tela aberta.'};
 const norm=value=>String(value).replace(/\s+/g,' ').trim();
 const safeText=value=>{
  const text=norm(value);if(!text||text.length>160)return null;
  const pieces=text.split(/\s*[,;]\s*/);
  return pieces.every(piece=>/^(?:[1-9]\s*[º°ªo.]?\s*tempos?|contraturno|selecione|buscar|pesquisar|\d{1,2}\s+(?:items?|itens?|selecionados?|selected))$/i.test(piece))?text:null;
 };
 const attributes=['id','class','type','role','for','tabindex','aria-checked','aria-selected','aria-expanded','aria-hidden','aria-controls','aria-owns','aria-labelledby'];
 let count=0,truncated=false;
 function visit(el,depth){
  if(count>=240||depth>18){truncated=true;return null;}
  if(['SCRIPT','STYLE','TEMPLATE','IFRAME','TABLE','TEXTAREA'].includes(el.tagName)||el.matches('input[type="password"],[contenteditable]'))return null;
  count++;
  const data={tag:el.tagName.toLowerCase()},attrs={};
  for(const name of attributes){const value=el.getAttribute(name);if(value!==null&&value.length<=500)attrs[name]=value;}
  for(const name of ['title','aria-label']){const value=safeText(el.getAttribute(name));if(value)attrs[name]=value;}
  if(Object.keys(attrs).length)data.attributes=attrs;
  const style=getComputedStyle(el);data.visible=!!el.getClientRects().length&&style.visibility!=='hidden'&&style.display!=='none'&&!el.closest('[hidden],[aria-hidden="true"]');
  if(el.tagName==='INPUT'&&el.type==='checkbox')data.checked=el.checked;
  if(el.tagName==='OPTION')data.selected=el.selected;
  for(const name of ['disabled','readOnly','multiple'])if(name in el)data[name]=!!el[name];
  const own=[...el.childNodes].filter(node=>node.nodeType===3).map(node=>node.textContent).join(' '),text=safeText(own);if(text)data.text=text;
  const children=[...el.children].map(child=>visit(child,depth+1)).filter(Boolean);if(children.length)data.children=children;
  return data;
 }
 const tree=visit(root,0);
 return {ok:true,diagnostic:{kind:'SIAGEITE-time-selector',version:1,nodes:count,truncated,tree}};
}
if(typeof module==='object'&&module.exports)module.exports=readAttendanceTimeDiagnostic;
