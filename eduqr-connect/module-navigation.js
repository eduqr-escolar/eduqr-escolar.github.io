/* Navigation only: upcoming modules do not read or write SIAGE records. */
(function(){
 'use strict';
 const paths={lessons:'simple.html',attendance:'attendance.html',grades:'grades.html'},current=location.pathname.split('/').pop();
 const tab=Number(new URL(location.href).searchParams.get('siageTab'));
 for(const link of document.querySelectorAll('.module-nav a[data-module]')){
  const path=paths[link.dataset.module];if(!path)continue;
  link.href=path+(Number.isInteger(tab)&&tab>0?'?siageTab='+tab:'');
  if(path===current)link.setAttribute('aria-current','page');
 }
})();
