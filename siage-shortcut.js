/* Official SIAGE access and upcoming SIAGE Pro Max announcement. */
(function(root){
  'use strict';
  function mount({host}){
    const doc=host.ownerDocument,tag=(type,text)=>{const el=doc.createElement(type);if(text!==undefined)el.textContent=text;return el;};
    const page=tag('div');page.className='settings-page siage-shortcut';
    const heading=tag('section');heading.className='settings-heading';
    const title=tag('h2','SIAGE');title.id='siageShortcutTitle';
    heading.append(title,tag('p','A extensão SIAGE Pro Max será lançada em breve.'));page.append(heading);
    const access=tag('section');access.className='settings-group';access.setAttribute('aria-labelledby','siageAccess');
    const accessTitle=tag('h3','SIAGE Professor');accessTitle.id='siageAccess';access.append(accessTitle);
    const actions=tag('div');actions.className='settings-actions';
    const portal=tag('a');portal.className='settings-action alt';portal.href='https://professor.see.pb.gov.br/auth';portal.target='_blank';portal.rel='noopener noreferrer';
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',width:'24',height:'24'}))svg.setAttribute(key,value);
    const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M14 3h7v7M21 3l-11 11M10 3H3v18h18v-7');svg.append(path);
    const text=tag('span');text.append(tag('strong','Abrir SIAGE Professor'),tag('small','Acesse o site oficial com sua conta de professor.'));portal.append(svg,text);
    actions.append(portal);access.append(actions);page.append(access);
    host.replaceChildren(page);
  }
  root.EduQRSiageShortcut=Object.freeze({mount});
})(globalThis);
