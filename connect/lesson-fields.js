/* Campos opcionais de preparação. Não modificam a checklist nem o SIAGE. */
function connectPedagogyFields(titleProvider){
 const W=ConnectWorkflows,el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const frame=el('details');frame.className='connect-pedagogy';frame.hidden=true;
 frame.append(el('summary','Detalhes pedagógicos para o SIAGE (opcional)'));
 const toggle=el('input');toggle.type='checkbox';
 const toggleLabel=el('label');toggleLabel.append(toggle,document.createTextNode(' Incluir detalhes neste arquivo'));frame.append(toggleLabel);
 const panel=el('div');panel.hidden=true;frame.append(panel);
 panel.append(el('p','Informe os dados reais da aula. Referências e opções do portal serão conferidas manualmente; esta etapa não faz lançamento no SIAGE.'));
 const picker=(label,values)=>{const s=el('select');s.append(new Option('Selecione',''));for(const [k,v] of Object.entries(values))s.append(new Option(v,k));const l=el('label',label);l.append(s);panel.append(l);return s};
 const mode=picker('Modo de aula',W.modeLabels),type=picker('Tipo de aula',W.typeLabels);
 const fields={},labels={};
 for(const [key,[title,max]] of Object.entries(W.pedagogyFields)){
  const input=el(key==='planReference'||key==='thematicUnit'?'input':'textarea');input.maxLength=max;if(input.tagName==='TEXTAREA')input.rows=2;
  const l=el('label',title);l.append(input);panel.append(l);fields[key]=input;labels[key]=l;
  if(key==='knowledgeObjects'){
   const use=el('button','Usar conteúdo da aula nos objetos de conhecimento');use.type='button';use.className='alt';
   use.onclick=()=>{const title=titleProvider();if(typeof title==='string'&&title.trim()){input.value=title.trim();confirmed.checked=false}};
   panel.append(use);
  }
 }
 const confirmed=el('input');confirmed.type='checkbox';const confirmation=el('label');confirmation.append(confirmed,document.createTextNode(' Conferi os dados pedagógicos desta aula.'));panel.append(confirmation);
 let selected=false;
 const refresh=()=>{
  frame.hidden=!selected;panel.hidden=!selected||!toggle.checked;toggle.disabled=!selected;
  const on=selected&&toggle.checked;
  mode.disabled=type.disabled=confirmed.disabled=!on;// Validação no envio evita erro de campo não focalizável quando detalhes estão fechados.
  const isPlan=type.value==='plano';labels.planReference.hidden=!isPlan;
  for(const [key,input] of Object.entries(fields)){input.disabled=!on||(key==='planReference'&&!isPlan);}
 };
 toggle.onchange=()=>{confirmed.checked=false;refresh()};type.onchange=()=>{confirmed.checked=false;refresh()};mode.onchange=()=>{confirmed.checked=false;refresh()};
 for(const input of Object.values(fields))input.oninput=()=>{confirmed.checked=false};
 refresh();
 return {element:frame,invalidate(){confirmed.checked=false},setSelected(value){selected=!!value;if(!selected)confirmed.checked=false;refresh()},read(){
  if(!selected||!toggle.checked)return {};
  const v={version:1,mode:mode.value,type:type.value,confirmed:confirmed.checked};for(const [key,input] of Object.entries(fields))v[key]=key==='planReference'&&type.value!=='plano'?'':input.value.trim().replace(/\r\n/g,'\n');
  try{return {pedagogy:W.validatePedagogy(v)}}catch(e){frame.open=true;throw e}
 }};
}
