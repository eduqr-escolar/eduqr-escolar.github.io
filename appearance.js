/* Appearance preference only; school records and session keys are untouched. */
(()=>{
  'use strict';
  const key='eduqr-appearance-v1',root=document.documentElement;
  const moon='<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>';
  const sun='<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/>';
  function apply(value){
    const dark=value==='dark';root.dataset.eduqrTheme=dark?'dark':'light';
    const button=document.getElementById('teacherAppearanceButton');if(!button)return;
    const label=dark?'Ativar modo claro':'Ativar modo escuro';
    button.setAttribute('aria-label',label);button.title=label;button.setAttribute('aria-pressed',String(dark));
    button.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(dark?sun:moon)+'</svg>';
  }
  let initial='light';try{initial=localStorage.getItem(key)==='dark'?'dark':'light';}catch{}
  apply(initial);
  function bind(){
    apply(root.dataset.eduqrTheme);
    document.getElementById('teacherAppearanceButton')?.addEventListener('click',()=>{
      const next=root.dataset.eduqrTheme==='dark'?'light':'dark';apply(next);
      try{localStorage.setItem(key,next);}catch{}
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
  window.addEventListener('storage',event=>{if(event.key===key)apply(event.newValue);});
})();
