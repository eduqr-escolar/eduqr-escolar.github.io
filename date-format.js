/* Brazilian display/input dates; persisted values remain ISO dates. */
const EduQRDates=(()=>{
 function valid(iso){if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return false;const d=new Date(iso+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===iso;}
 function toISO(value){const text=String(value??'').trim();if(!text)return '';const match=text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!match)return null;const iso=match[3]+'-'+match[2]+'-'+match[1];return valid(iso)?iso:null;}
 function format(value){const text=String(value??''),iso=text.slice(0,10);return valid(iso)?iso.split('-').reverse().join('/'):text;}
 function wire(input){
  if(input.dataset.dateReady)return;input.dataset.dateReady='true';input.placeholder='DD/MM/AAAA';input.inputMode='numeric';input.maxLength=10;
  const wrap=document.createElement('span');wrap.className='eduqr-date-control';wrap.style.cssText='display:flex;align-items:center;gap:6px;min-width:0;max-width:100%';input.before(wrap);wrap.append(input);input.style.minWidth='0';input.style.flex='1 1 0';
  const control=document.createElement('span');control.style.cssText='position:relative;display:grid;place-items:center;flex:0 0 44px;width:44px;height:44px;border:1px solid currentColor;border-radius:10px';control.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>';
  const picker=document.createElement('input');picker.type='date';picker.lang='pt-BR';picker.setAttribute('aria-label','Escolher data no calendário');picker.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0;padding:0;cursor:pointer';picker.min=input.getAttribute('min')||'';picker.max=input.getAttribute('max')||'';control.append(picker);wrap.append(control);
  function validate(){const iso=toISO(input.value);input.setCustomValidity(iso===null?'Informe uma data válida no formato DD/MM/AAAA.':iso&&((picker.min&&iso<picker.min)||(picker.max&&iso>picker.max))?'Informe uma data dentro do período permitido.':'');picker.value=iso||'';}
  picker.addEventListener('click',()=>{if(picker.showPicker)try{picker.showPicker();}catch{}});
  picker.addEventListener('change',()=>{input.value=format(picker.value);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));});
  input.addEventListener('input',()=>{const digits=input.value.replace(/\D/g,'').slice(0,8);input.value=digits.slice(0,2)+(digits.length>2?'/'+digits.slice(2,4):'')+(digits.length>4?'/'+digits.slice(4):'');validate();});input.addEventListener('change',validate);validate();
 }
 function mount(root=document){for(const input of root.querySelectorAll('input[data-date-br]'))wire(input);}
 return {format,toISO,valid,mount};
})();
if(typeof module!=='undefined')module.exports=EduQRDates;
if(typeof document!=='undefined'){const start=()=>{EduQRDates.mount();new MutationObserver(()=>EduQRDates.mount()).observe(document.body,{childList:true,subtree:true});};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();}
