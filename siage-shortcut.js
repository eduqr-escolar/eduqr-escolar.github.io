/* SIAGE integration remains unavailable while development and validation continue. */
(function(root){
  'use strict';
  function mount({host}){
    const doc=host.ownerDocument,tag=(type,text)=>{const el=doc.createElement(type);if(text!==undefined)el.textContent=text;return el;};
    const section=tag('section');section.className='siage-shortcut';section.setAttribute('aria-labelledby','siageShortcutTitle');
    const title=tag('h2','SIAGE');title.id='siageShortcutTitle';section.append(title);
    section.append(tag('p','Em construção.'));
    const actions=tag('div');actions.className='siage-shortcut-actions';
    const portal=tag('a','Abrir SIAGE oficial');portal.href='https://professor.see.pb.gov.br/auth';portal.target='_blank';portal.rel='noopener noreferrer';
    actions.append(portal);section.append(actions);host.replaceChildren(section);
  }
  root.EduQRSiageShortcut=Object.freeze({mount});
})(globalThis);
